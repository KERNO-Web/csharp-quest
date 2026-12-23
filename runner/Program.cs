using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Runtime.InteropServices.JavaScript;
using System.Text;
using System.Text.Json;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.Emit;

public static partial class Runner
{
    static readonly List<MetadataReference> Refs = new();
    const int MaxOut = 20000;

    public static void Main() { }

    [JSExport]
    public static void AddReference(byte[] image) => Refs.Add(MetadataReference.CreateFromImage(image));

    static readonly CSharpParseOptions Parse = new(LanguageVersion.Latest);
    static SyntaxTree File(string text, string name) => CSharpSyntaxTree.ParseText(text, Parse, name, Encoding.UTF8);
    static CSharpCompilation baseComp;
    static CSharpCompilation Base => baseComp ??= CSharpCompilation.Create("UserProgram", new[] {
            File("global using System; global using System.Collections.Generic; global using System.Linq;", "_usings.cs"),
            File("static class __Stdin { public static System.IO.StringReader R = new System.IO.StringReader(\"\"); public static string ReadLine() => R.ReadLine(); public static int Read() => R.Read(); }", "_stdin.cs"),
            File("sealed class __Hang : System.Exception { public __Hang() : base(\"hang\") {} } static class __Guard { public static int L; static long n; static readonly System.Diagnostics.Stopwatch sw = System.Diagnostics.Stopwatch.StartNew(); public static void Tick() { n++; if (n > 30000000 || ((n & 0x3FFF) == 0 && sw.ElapsedMilliseconds > 4000)) throw new __Hang(); } public static void Enter() { Tick(); System.Runtime.CompilerServices.RuntimeHelpers.EnsureSufficientExecutionStack(); } }", "_guard.cs"),
            File("static class __T { public static System.Action<int, object, object[]> H; public static void E(int id, object[] v) => H(id, null, v); public static T V<T>(int id, T x, object[] v) { H(id, x, v); return x; } }", "_trace.cs")
        }, Refs, new CSharpCompilationOptions(OutputKind.ConsoleApplication,
                optimizationLevel: OptimizationLevel.Debug, allowUnsafe: false, concurrentBuild: false,
                specificDiagnosticOptions: new Dictionary<string, ReportDiagnostic> { ["CS0105"] = ReportDiagnostic.Suppress, ["CS8019"] = ReportDiagnostic.Suppress }));

    /// <summary>Код ученика и проверка. forRun: ввод с клавиатуры подменяется, длина строк при этом не меняется</summary>
    static CSharpCompilation Build(string[] sources, bool forRun) => Base.AddSyntaxTrees(sources.Select((x, i) =>
        File(forRun ? x.Replace("Console.ReadLine(", "__Stdin.ReadLine(").Replace("Console.Read(", "__Stdin.Read(") : x, i == 0 ? "main.cs" : $"test{i}.cs")));
    static SyntaxTree MainOf(CSharpCompilation c) => c.SyntaxTrees.First(t => t.FilePath == "main.cs");

    static List<Diag> Diags(IEnumerable<Diagnostic> all, SemanticModel fix = null) => all
        .Where(d => d.Severity == DiagnosticSeverity.Error || (d.Severity == DiagnosticSeverity.Warning && d.Location.SourceTree?.FilePath == "main.cs"))
        .Select(d =>
        {
            var span = d.Location.GetLineSpan();
            return new Diag
            {
                id = d.Id,
                severity = d.Severity == DiagnosticSeverity.Error ? "error" : "warning",
                file = d.Location.SourceTree?.FilePath ?? "",
                line = span.StartLinePosition.Line + 1,
                col = span.StartLinePosition.Character + 1,
                endLine = span.EndLinePosition.Line + 1,
                endCol = span.EndLinePosition.Character + 1,
                s = d.Location.SourceSpan.Start, e = d.Location.SourceSpan.End,
                msg = d.GetMessage(),
                args = ExtractArgs(d),
                fix = fix != null && d.Location.SourceTree == fix.SyntaxTree ? Ide.Closest(fix, d) : null
            };
        }).ToList();

    // ---------- редактор ----------
    [JSExport]
    public static string Check(string[] sources)
    {
        var comp = Build(sources, false); var m = comp.GetSemanticModel(MainOf(comp));
        return JsonSerializer.Serialize(new CheckResult { diags = Diags(comp.GetDiagnostics(), m), marks = Ide.Marks(m) }, RunnerJson.Default.CheckResult);
    }
    static SemanticModel Model(string[] sources) { var c = Build(sources, false); return c.GetSemanticModel(MainOf(c)); }
    [JSExport]
    public static string Complete(string[] sources, int pos) => JsonSerializer.Serialize(Ide.Complete(Model(sources), pos), RunnerJson.Default.CompleteResult);
    [JSExport]
    public static string Hover(string[] sources, int pos) => JsonSerializer.Serialize(Ide.Hover(Model(sources), pos), RunnerJson.Default.HoverResult);
    [JSExport]
    public static string Sign(string[] sources, int pos) => JsonSerializer.Serialize(Ide.Sign(Model(sources), pos), RunnerJson.Default.SignResult);

    // sources: [userCode, harness?]. Returns JSON {ok, stage, out, diags[], error?}
    [JSExport]
    public static string Run(string[] sources, string stdin) => Go(sources, stdin, false);
    /// <summary>То же, что Run, плюс снимок всех переменных после каждой команды</summary>
    [JSExport]
    public static string Trace(string[] sources, string stdin) => Go(sources, stdin, true);

    static string Go(string[] sources, string stdin, bool trace)
    {
        Tracer tracer = null;
        var comp = Build(sources, true);
        var all = comp.GetDiagnostics();
        var diags = Diags(all);

        if (all.Any(d => d.Severity == DiagnosticSeverity.Error))
            return Json(new Result { ok = false, stage = "compile", diags = diags });

        using var pe = new MemoryStream();
        using var pdb = new MemoryStream();
        List<Ev> evs = null; EmitResult emit = null;
        // показ по шагам: если с условиями не собралось, пробуем без них
        foreach (var conds in trace ? new[] { true, false } : new[] { false })
        {
            // Insert loop/recursion guards so a hang never freezes the page.
            var guarded = comp;
            foreach (var t in comp.SyntaxTrees.Where(t => t.FilePath == "main.cs" || t.FilePath.StartsWith("test")))
            {
                CSharpSyntaxRewriter rw = new GuardRewriter();
                if (trace && t.FilePath == "main.cs") { var tr = new TraceRewriter(comp.GetSemanticModel(t), conds); evs = tr.Evs; rw = tr; }
                guarded = guarded.ReplaceSyntaxTree(t, t.WithRootAndOptions(rw.Visit(t.GetRoot()), t.Options));
            }
            pe.SetLength(0); pdb.SetLength(0);
            emit = guarded.Emit(pe, pdb, options: new EmitOptions(debugInformationFormat: DebugInformationFormat.PortablePdb));
            if (emit.Success) break;
        }
        if (!emit.Success)
            return Json(new Result { ok = false, stage = "compile", diags = emit.Diagnostics.Where(d => d.Severity == DiagnosticSeverity.Error).Select(d => new Diag { id = d.Id, severity = "error", file = trace ? d.Location.SourceTree?.ToString().Substring(d.Location.SourceSpan.Start) ?? "" : "", line = 0, col = 0, msg = d.GetMessage(), args = Array.Empty<string>() }).ToList() });

        var asm = Assembly.Load(pe.ToArray(), pdb.ToArray());
        var entry = asm.EntryPoint;
        var writer = new CappedWriter(MaxOut);
        var oldOut = Console.Out;
        Console.SetOut(writer);
        var stdinField = asm.GetType("__Stdin")?.GetField("R");
        stdinField?.SetValue(null, new StringReader(stdin ?? ""));
        if (trace)
        {
            var own = MainOf(comp).GetRoot().DescendantNodes().OfType<Microsoft.CodeAnalysis.CSharp.Syntax.ConstructorDeclarationSyntax>().Where(c => c.Modifiers.Any(SyntaxKind.StaticKeyword)).Select(c => c.Identifier.Text).ToHashSet();
            tracer = new Tracer(evs, () => writer.GetStringBuilder().Length, asm, own);
            asm.GetType("__T").GetField("H").SetValue(null, (Action<int, object, object[]>)tracer.On);
        }
        string Json(Result r) { r.steps = tracer?.Steps; r.cut = tracer?.Cut ?? false; return Runner.Json(r); }
        try
        {
            var ps = entry.GetParameters();
            var ret = entry.Invoke(null, ps.Length == 1 ? new object[] { Array.Empty<string>() } : null);
            return Json(new Result { ok = true, stage = "run", output = writer.ToString(), diags = diags });
        }
        catch (TargetInvocationException tie) when (tie.InnerException != null)
        {
            var ex = tie.InnerException;
            if (ex.GetType().Name == "__Hang" || ex is InsufficientExecutionStackException)
                return Json(new Result { ok = false, stage = "timeout", output = writer.ToString(), diags = diags,
                    error = new Err { type = ex is InsufficientExecutionStackException ? "StackOverflowException" : "Hang", message = "", line = LastLine(asm) } });
            return Json(new Result
            {
                ok = false, stage = "runtime", output = writer.ToString(), diags = diags,
                error = new Err { type = ex.GetType().Name, message = ex.Message, line = LastLine(asm) }
            });
        }
        catch (Exception ex)
        {
            return Json(new Result { ok = false, stage = "runtime", output = writer.ToString(), diags = diags,
                error = new Err { type = ex.GetType().Name, message = ex.Message } });
        }
        finally
        {
            Console.SetOut(oldOut);
        }
    }

    static string[] ExtractArgs(Diagnostic d)
    {
        try
        {
            var prop = d.GetType().GetProperty("Arguments", BindingFlags.Instance | BindingFlags.NonPublic | BindingFlags.Public);
            if (prop?.GetValue(d) is IEnumerable<object> a) return a.Select(x => x?.ToString() ?? "").ToArray();
        }
        catch { }
        return Array.Empty<string>();
    }

    static int LastLine(Assembly asm)
    {
        try { return (int)(asm.GetType("__Guard")?.GetField("L")?.GetValue(null) ?? 0); } catch { return 0; }
    }

    static int FindLine(Exception ex)
    {
        var st = new System.Diagnostics.StackTrace(ex, true);
        foreach (var f in st.GetFrames() ?? Array.Empty<System.Diagnostics.StackFrame>())
        {
            if (f.GetFileName() == "main.cs" && f.GetFileLineNumber() > 0) return f.GetFileLineNumber();
        }
        return 0;
    }

    static string Json(Result r) => JsonSerializer.Serialize(r, RunnerJson.Default.Result);

    sealed class CappedWriter : StringWriter
    {
        readonly int cap; public bool Truncated;
        public CappedWriter(int cap) { this.cap = cap; }
        public override void Write(char value)
        {
            if (GetStringBuilder().Length >= cap) { Truncated = true; return; }
            base.Write(value);
        }
        public override void Write(string value)
        {
            if (value == null) return;
            var sb = GetStringBuilder();
            if (sb.Length >= cap) { Truncated = true; return; }
            base.Write(value.Length + sb.Length > cap ? value.Substring(0, cap - sb.Length) : value);
        }
        public override void Write(char[] buffer, int index, int count) => Write(new string(buffer, index, count));
    }
}

sealed class GuardRewriter : CSharpSyntaxRewriter
{
    static Microsoft.CodeAnalysis.CSharp.Syntax.StatementSyntax G(string m) => SyntaxFactory.ParseStatement("__Guard." + m + "();");
    static Microsoft.CodeAnalysis.CSharp.Syntax.BlockSyntax Wrap(Microsoft.CodeAnalysis.CSharp.Syntax.StatementSyntax st)
        => st is Microsoft.CodeAnalysis.CSharp.Syntax.BlockSyntax b ? b.WithStatements(b.Statements.Insert(0, G("Tick"))) : SyntaxFactory.Block(G("Tick"), st);
    static Microsoft.CodeAnalysis.CSharp.Syntax.StatementSyntax Mark(SyntaxNode n) => SyntaxFactory.ParseStatement("__Guard.L=" + (n.GetLocation().GetLineSpan().StartLinePosition.Line + 1) + ";");
    public override SyntaxNode VisitBlock(Microsoft.CodeAnalysis.CSharp.Syntax.BlockSyntax n)
    {
        var list = new List<Microsoft.CodeAnalysis.CSharp.Syntax.StatementSyntax>();
        foreach (var st in n.Statements)
        {
            if (st is not Microsoft.CodeAnalysis.CSharp.Syntax.LocalFunctionStatementSyntax) list.Add(Mark(st));
            list.Add((Microsoft.CodeAnalysis.CSharp.Syntax.StatementSyntax)Visit(st));
        }
        return n.WithStatements(SyntaxFactory.List(list));
    }
    public override SyntaxNode VisitSwitchSection(Microsoft.CodeAnalysis.CSharp.Syntax.SwitchSectionSyntax n)
    {
        var list = new List<Microsoft.CodeAnalysis.CSharp.Syntax.StatementSyntax>();
        foreach (var st in n.Statements) { list.Add(Mark(st)); list.Add((Microsoft.CodeAnalysis.CSharp.Syntax.StatementSyntax)Visit(st)); }
        return n.WithStatements(SyntaxFactory.List(list));
    }
    public override SyntaxNode VisitCompilationUnit(Microsoft.CodeAnalysis.CSharp.Syntax.CompilationUnitSyntax n)
    {
        var members = new List<Microsoft.CodeAnalysis.CSharp.Syntax.MemberDeclarationSyntax>();
        foreach (var m in n.Members)
        {
            if (m is Microsoft.CodeAnalysis.CSharp.Syntax.GlobalStatementSyntax g && g.Statement is not Microsoft.CodeAnalysis.CSharp.Syntax.LocalFunctionStatementSyntax)
                members.Add(SyntaxFactory.GlobalStatement(Mark(g)));
            members.Add((Microsoft.CodeAnalysis.CSharp.Syntax.MemberDeclarationSyntax)Visit(m));
        }
        return n.WithMembers(SyntaxFactory.List(members));
    }
    public override SyntaxNode VisitWhileStatement(Microsoft.CodeAnalysis.CSharp.Syntax.WhileStatementSyntax n) { n = (Microsoft.CodeAnalysis.CSharp.Syntax.WhileStatementSyntax)base.VisitWhileStatement(n); return n.WithStatement(Wrap(n.Statement)); }
    public override SyntaxNode VisitDoStatement(Microsoft.CodeAnalysis.CSharp.Syntax.DoStatementSyntax n) { n = (Microsoft.CodeAnalysis.CSharp.Syntax.DoStatementSyntax)base.VisitDoStatement(n); return n.WithStatement(Wrap(n.Statement)); }
    public override SyntaxNode VisitForStatement(Microsoft.CodeAnalysis.CSharp.Syntax.ForStatementSyntax n) { n = (Microsoft.CodeAnalysis.CSharp.Syntax.ForStatementSyntax)base.VisitForStatement(n); return n.WithStatement(Wrap(n.Statement)); }
    public override SyntaxNode VisitForEachStatement(Microsoft.CodeAnalysis.CSharp.Syntax.ForEachStatementSyntax n) { n = (Microsoft.CodeAnalysis.CSharp.Syntax.ForEachStatementSyntax)base.VisitForEachStatement(n); return n.WithStatement(Wrap(n.Statement)); }
    public override SyntaxNode VisitLabeledStatement(Microsoft.CodeAnalysis.CSharp.Syntax.LabeledStatementSyntax n) { n = (Microsoft.CodeAnalysis.CSharp.Syntax.LabeledStatementSyntax)base.VisitLabeledStatement(n); return n.WithStatement(Wrap(n.Statement)); }
    public override SyntaxNode VisitMethodDeclaration(Microsoft.CodeAnalysis.CSharp.Syntax.MethodDeclarationSyntax n) { n = (Microsoft.CodeAnalysis.CSharp.Syntax.MethodDeclarationSyntax)base.VisitMethodDeclaration(n); return n.Body == null ? n : n.WithBody(n.Body.WithStatements(n.Body.Statements.Insert(0, G("Enter")))); }
    public override SyntaxNode VisitLocalFunctionStatement(Microsoft.CodeAnalysis.CSharp.Syntax.LocalFunctionStatementSyntax n) { n = (Microsoft.CodeAnalysis.CSharp.Syntax.LocalFunctionStatementSyntax)base.VisitLocalFunctionStatement(n); return n.Body == null ? n : n.WithBody(n.Body.WithStatements(n.Body.Statements.Insert(0, G("Enter")))); }
    public override SyntaxNode VisitConstructorDeclaration(Microsoft.CodeAnalysis.CSharp.Syntax.ConstructorDeclarationSyntax n) { n = (Microsoft.CodeAnalysis.CSharp.Syntax.ConstructorDeclarationSyntax)base.VisitConstructorDeclaration(n); return n.Body == null ? n : n.WithBody(n.Body.WithStatements(n.Body.Statements.Insert(0, G("Enter")))); }
    public override SyntaxNode VisitAccessorDeclaration(Microsoft.CodeAnalysis.CSharp.Syntax.AccessorDeclarationSyntax n) { n = (Microsoft.CodeAnalysis.CSharp.Syntax.AccessorDeclarationSyntax)base.VisitAccessorDeclaration(n); return n.Body == null ? n : n.WithBody(n.Body.WithStatements(n.Body.Statements.Insert(0, G("Enter")))); }
}

public class Diag { public int s { get; set; } public int e { get; set; } public string fix { get; set; } public string id { get; set; } public string severity { get; set; } public string file { get; set; } public int line { get; set; } public int col { get; set; } public int endLine { get; set; } public int endCol { get; set; } public string msg { get; set; } public string[] args { get; set; } }
public class Err { public string type { get; set; } public string message { get; set; } public int line { get; set; } }
public class Result { public bool ok { get; set; } public string stage { get; set; } public string output { get; set; } public List<Diag> diags { get; set; } public Err error { get; set; } public List<TStep> steps { get; set; } public bool cut { get; set; } }

[System.Text.Json.Serialization.JsonSerializable(typeof(Result))]
[System.Text.Json.Serialization.JsonSerializable(typeof(CheckResult))]
[System.Text.Json.Serialization.JsonSerializable(typeof(CompleteResult))]
[System.Text.Json.Serialization.JsonSerializable(typeof(HoverResult))]
[System.Text.Json.Serialization.JsonSerializable(typeof(SignResult))]
public partial class RunnerJson : System.Text.Json.Serialization.JsonSerializerContext { }
