using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Runtime.CompilerServices;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.CSharp.Syntax;
using Microsoft.CodeAnalysis.Text;

// Показ программы по шагам: код переписывается так, чтобы после каждой команды сообщать значения переменных.

/// <summary>Одно место в коде, где программа отчитывается</summary>
sealed class Ev
{
    public string Kind; public int Start, End, Line; public string X;
    public string[] Names; public string[] Types; public bool[] Boxy; // Boxy: переменная типа object или интерфейса, значение внутри лежит в куче
    public Dictionary<string, string> Refs;  // call: параметр ref/out → переменная снаружи
    public string[] RefParams;               // enter: какие параметры ref/out/in
}

public class TVal { public string n { get; set; } public string t { get; set; } public string v { get; set; } public int r { get; set; } public List<TVal> items { get; set; } }
public class TFrame { public string n { get; set; } public List<TVal> vars { get; set; } }
public class THeap { public int id { get; set; } public string t { get; set; } public string k { get; set; } public List<TVal> items { get; set; } }
public class TStep
{
    public string k { get; set; } public int s { get; set; } public int e { get; set; } public int line { get; set; } public int o { get; set; }
    public string x { get; set; } public TVal val { get; set; }
    public List<TFrame> frames { get; set; } public List<THeap> heap { get; set; } public List<TVal> stat { get; set; }
}

sealed class Tracer
{
    const int MaxSteps = 400, MaxItems = 12, MaxHeap = 18;
    readonly List<Ev> evs; readonly Func<int> outLen; readonly List<FieldInfo> stat = new();
    readonly Dictionary<object, int> ids = new(ReferenceEqualityComparer.Instance);
    sealed class Frame { public string Name; public Ev At; public object[] Vals; public string[] RefParams; public Dictionary<string, string> Refs; }
    readonly List<Frame> stack = new();
    public readonly List<TStep> Steps = new(); public bool Cut;
    Dictionary<string, string> pending;

    public Tracer(List<Ev> evs, Func<int> outLen, Assembly asm, HashSet<string> skipStatic)
    {
        this.evs = evs; this.outLen = outLen;
        foreach (var t in asm.GetTypes().Where(t => !t.Name.StartsWith("__") && !t.Name.StartsWith("<") && !t.IsEnum && !t.ContainsGenericParameters && !skipStatic.Contains(t.Name)))
            foreach (var f in t.GetFields(BindingFlags.Static | BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.DeclaredOnly))
                if (!f.IsLiteral && !f.Name.Contains("CachedAnonymous") && !f.Name.StartsWith("<>")) stat.Add(f);
    }

    public void On(int id, object val, object[] v)
    {
        var ev = evs[id];
        if (ev.Kind == "leave") { if (stack.Count > 0) stack.RemoveAt(stack.Count - 1); return; }
        if (ev.Kind == "enter") { stack.Add(new Frame { Name = ev.X, RefParams = ev.RefParams, Refs = pending }); pending = null; }
        if (stack.Count == 0) stack.Add(new Frame { Name = "Main" });
        var top = stack[^1]; top.At = ev; top.Vals = v;
        if (ev.Kind == "call") pending = ev.Refs;
        // ref и out: это та же самая переменная, поэтому снаружи значение меняется сразу
        for (int i = stack.Count - 1; i > 0; i--)
        {
            var f = stack[i]; var low = stack[i - 1];
            if (f.Refs == null || f.RefParams == null || low.At == null) continue;
            foreach (var p in f.RefParams)
                if (f.Refs.TryGetValue(p, out var name))
                {
                    int from = Array.IndexOf(f.At.Names, p), to = Array.IndexOf(low.At.Names, name);
                    if (from >= 0 && to >= 0) low.Vals[to] = f.Vals[from];
                }
        }
        if (Steps.Count >= MaxSteps) { Cut = true; return; }
        var heap = new List<THeap>(); var seen = new HashSet<int>();
        var step = new TStep { k = ev.Kind, s = ev.Start, e = ev.End, line = ev.Line, o = outLen(), x = ev.X, frames = new() };
        foreach (var f in stack.Skip(Math.Max(0, stack.Count - 7)))
        {
            var tf = new TFrame { n = f.Name, vars = new() };
            if (f.At != null) for (int i = 0; i < f.At.Names.Length; i++)
            {
                var tv = Show(f.At.Names[i], f.Vals[i], f.At.Boxy[i], heap, seen, 0);
                tv.t = (f.RefParams?.Contains(tv.n) == true ? "ref " : "") + f.At.Types[i];
                tf.vars.Add(tv);
            }
            step.frames.Add(tf);
        }
        if (ev.Kind is "if" or "loop" or "ret" or "init" or "switch") step.val = Show(ev.X, val, false, heap, seen, 0);
        step.stat = new();
        foreach (var f in stat)
            try { var tv = Show(f.DeclaringType.Name + "." + Pretty(f.Name), f.GetValue(null), Boxy(f.FieldType), heap, seen, 0); step.stat.Add(tv); } catch { }
        step.heap = heap;
        Steps.Add(step);
    }

    static bool Boxy(Type t) => t == typeof(object) || t.IsInterface || t == typeof(ValueType) || t == typeof(Enum);
    static string Pretty(string n) => n.StartsWith("<") && n.Contains(">k__") ? n.Substring(1, n.IndexOf('>') - 1) : n;
    public static string TypeName(Type t)
    {
        if (t.IsArray) return TypeName(t.GetElementType()) + "[" + new string(',', t.GetArrayRank() - 1) + "]";
        if (Nullable.GetUnderlyingType(t) is Type u) return TypeName(u) + "?";
        var s = Type.GetTypeCode(t) switch { TypeCode.Int32 when !t.IsEnum => "int", TypeCode.Int64 => "long", TypeCode.Double => "double", TypeCode.Single => "float", TypeCode.Decimal => "decimal", TypeCode.Boolean => "bool", TypeCode.Char => "char", TypeCode.String => "string", TypeCode.Byte => "byte", _ => null };
        if (s != null) return s;
        if (t == typeof(object)) return "object";
        if (t.IsGenericType) return t.Name.Split('`')[0] + "<" + string.Join(", ", t.GetGenericArguments().Select(TypeName)) + ">";
        return t.Name;
    }

    TVal Show(string name, object x, bool boxy, List<THeap> heap, HashSet<int> seen, int depth)
    {
        var tv = new TVal { n = name };
        if (x == null) { tv.v = "null"; return tv; }
        var t = x.GetType();
        if (x is string s) { tv.v = "\"" + (s.Length > 60 ? s.Substring(0, 60) + "…" : s) + "\""; return tv; }
        if (t.IsValueType && !boxy)
        {
            if (Plain(x) is string p) { tv.v = p; return tv; }
            tv.t = TypeName(t);
            tv.items = depth > 3 ? new() : Fields(x, t, heap, seen, depth + 1);
            return tv;
        }
        tv.r = Ref(x, t, heap, seen, depth);
        tv.v = TypeName(t);
        return tv;
    }

    static string Plain(object x) => x switch
    {
        bool b => b ? "true" : "false",
        char c => "'" + c + "'",
        Enum e => e.ToString(),
        IFormattable f when x.GetType().IsPrimitive || x is decimal || x is DateTime || x is TimeSpan || x is Guid => f.ToString(null, System.Globalization.CultureInfo.InvariantCulture),
        _ => null
    };

    List<TVal> Fields(object x, Type t, List<THeap> heap, HashSet<int> seen, int depth)
    {
        var chain = new List<Type>();
        for (var c = t; c != null && c != typeof(object) && c != typeof(ValueType) && c != typeof(Exception); c = c.BaseType) chain.Insert(0, c);
        var res = new List<TVal>();
        foreach (var c in chain)
            foreach (var f in c.GetFields(BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.DeclaredOnly))
            {
                if (res.Count >= MaxItems) return res;
                res.Add(Show(Pretty(f.Name), f.GetValue(x), Boxy(f.FieldType), heap, seen, depth));
            }
        return res;
    }

    int Ref(object x, Type t, List<THeap> heap, HashSet<int> seen, int depth)
    {
        if (!ids.TryGetValue(x, out int id)) ids[x] = id = ids.Count + 1;
        if (!seen.Add(id) || heap.Count >= MaxHeap) return id;
        var h = new THeap { id = id, t = TypeName(t), items = new() };
        heap.Add(h);
        if (depth > 5) return id;
        if (t.IsValueType) { h.k = "box"; h.items.Add(Show("", x, false, heap, seen, depth + 1)); return id; }
        if (x is Array { Rank: 1 } a)
        {
            h.k = "list"; bool b = Boxy(t.GetElementType());
            for (int i = 0; i < a.Length && i < MaxItems; i++) h.items.Add(Show("[" + i + "]", a.GetValue(i), b, heap, seen, depth + 1));
            if (a.Length > MaxItems) h.items.Add(new TVal { n = "", v = "и ещё " + (a.Length - MaxItems) });
        }
        else if (x is Array g)
        {
            h.k = "grid"; int rows = g.GetLength(0), cols = g.Rank > 1 ? g.GetLength(1) : 1;
            if (g.Rank == 2) for (int i = 0; i < rows && i < MaxItems; i++)
                h.items.Add(new TVal { n = "[" + i + "]", v = string.Join("  ", Enumerable.Range(0, Math.Min(cols, MaxItems)).Select(j => Show("", g.GetValue(i, j), false, new(), new(), 9).v)) });
        }
        else if (x is IDictionary d)
        {
            h.k = "dict"; int n = 0;
            foreach (DictionaryEntry e in d) { if (n++ >= MaxItems) break; h.items.Add(Show("[" + Show("", e.Key, false, heap, seen, 9).v + "]", e.Value, false, heap, seen, depth + 1)); }
        }
        else if (x is Exception ex)
        {
            h.k = "obj"; h.items.Add(new TVal { n = "Message", v = "\"" + (ex.GetType().Assembly == typeof(object).Assembly ? "…" : ex.Message) + "\"" });
            h.items.AddRange(Fields(x, t, heap, seen, depth + 1).Where(f => ex.GetType().Assembly != typeof(object).Assembly));
        }
        else if (x is System.Text.StringBuilder sb) { h.k = "obj"; h.items.Add(new TVal { n = "", v = "\"" + (sb.Length > 60 ? sb.ToString(0, 60) + "…" : sb.ToString()) + "\"" }); }
        else if (x is ICollection && t.Assembly == typeof(object).Assembly || x is IEnumerable && t.Namespace?.StartsWith("System.Collections") == true)
        {
            h.k = "list"; int n = 0;
            foreach (var e in (IEnumerable)x) { if (n >= MaxItems) break; h.items.Add(Show("[" + n++ + "]", e, false, heap, seen, depth + 1)); }
        }
        else if (t.Namespace?.StartsWith("System") == true || x is Delegate) h.k = "sys";
        else { h.k = "obj"; h.items = Fields(x, t, heap, seen, depth + 1); }
        return id;
    }
}

sealed class TraceRewriter : CSharpSyntaxRewriter
{
    readonly SemanticModel m; readonly bool conds;
    public readonly List<Ev> Evs = new();
    public TraceRewriter(SemanticModel m, bool conds) { this.m = m; this.conds = conds; }

    // ---------- события ----------
    static readonly SymbolDisplayFormat Short = SymbolDisplayFormat.MinimallyQualifiedFormat;
    int Add(string kind, TextSpan span, (string name, ITypeSymbol type)[] vars, string x = null)
    {
        Evs.Add(new Ev
        {
            Kind = kind, Start = span.Start, End = span.End, X = x, Line = m.SyntaxTree.GetLineSpan(span).StartLinePosition.Line + 1,
            Names = vars.Select(v => v.name).ToArray(), Types = vars.Select(v => v.type.ToDisplayString(Short)).ToArray(),
            Boxy = vars.Select(v => v.type.SpecialType == SpecialType.System_Object || v.type.TypeKind == TypeKind.Interface).ToArray()
        });
        return Evs.Count - 1;
    }
    static string Esc(string n) => n == "this" ? n : SyntaxFacts.GetKeywordKind(n) != SyntaxKind.None ? "@" + n : n;
    static string Arr((string name, ITypeSymbol type)[] vars) => "new object[] { " + string.Join(", ", vars.Select(v => Esc(v.name))) + " }";
    StatementSyntax E(string kind, TextSpan span, (string, ITypeSymbol)[] vars, string x = null) { int id = Add(kind, span, vars, x); return SyntaxFactory.ParseStatement($"__T.E({id}, {Arr(vars)});"); }
    ExpressionSyntax V(string kind, TextSpan span, (string, ITypeSymbol)[] vars, string x, ITypeSymbol t, ExpressionSyntax value)
    {
        int id = Add(kind, span, vars, x);
        return SyntaxFactory.InvocationExpression(SyntaxFactory.ParseExpression($"__T.V<{t.ToDisplayString(SymbolDisplayFormat.FullyQualifiedFormat)}>"),
            SyntaxFactory.ArgumentList(SyntaxFactory.SeparatedList(new[] {
                SyntaxFactory.Argument(SyntaxFactory.LiteralExpression(SyntaxKind.NumericLiteralExpression, SyntaxFactory.Literal(id))),
                SyntaxFactory.Argument(value.WithoutTrivia()), SyntaxFactory.Argument(SyntaxFactory.ParseExpression(Arr(vars))) })));
    }
    static StatementSyntax G(string call) => SyntaxFactory.ParseStatement("__Guard." + call + "();");
    StatementSyntax Mark(SyntaxNode n) => SyntaxFactory.ParseStatement("__Guard.L=" + (m.SyntaxTree.GetLineSpan(n.Span).StartLinePosition.Line + 1) + ";");

    // ---------- какие переменные видны и уже заполнены ----------
    (string, ITypeSymbol)[] Vars(StatementSyntax st, bool after, int pos)
    {
        IEnumerable<ISymbol> set = Array.Empty<ISymbol>();
        try { var f = m.AnalyzeDataFlow(st); if (f.Succeeded) set = after ? f.DefinitelyAssignedOnExit : f.DefinitelyAssignedOnEntry; } catch { }
        var res = new List<(string, ITypeSymbol)>();
        for (var o = m.GetEnclosingSymbol(pos); o is IMethodSymbol ms; o = o.ContainingSymbol)
        {
            if (ms.MethodKind is MethodKind.LocalFunction or MethodKind.LambdaMethod or MethodKind.AnonymousFunction && !ms.IsStatic) continue;
            if (!ms.IsStatic && ms.ContainingType != null) res.Add(("this", ms.ContainingType));
            break;
        }
        foreach (var s in set.OrderBy(s => s.Locations.FirstOrDefault()?.SourceSpan.Start ?? 0))
        {
            var t = s switch { ILocalSymbol l => l.Type, IParameterSymbol p => p.Type, _ => null };
            if (t == null || s.Name is "" or "this" or "args" || t.IsRefLikeType || t is IPointerTypeSymbol || t.TypeKind == TypeKind.Error) continue;
            if (!m.LookupSymbols(pos, name: s.Name).Contains(s, SymbolEqualityComparer.Default) && !s.IsImplicitlyDeclared) continue;
            res.Add((s.Name, t));
        }
        return res.Take(14).ToArray();
    }
    (string, ITypeSymbol)[] After(StatementSyntax st) => Vars(st, true, Math.Max(st.SpanStart, st.Span.End - 1)); // сразу за последней командой файла локальных имён уже нет
    (string, ITypeSymbol)[] Before(StatementSyntax st) => Vars(st, false, st.SpanStart);
    (string, ITypeSymbol)[] Inside(StatementSyntax body) => Vars(body, false, body is BlockSyntax b ? b.OpenBraceToken.Span.End : body.SpanStart);

    /// <summary>Вызовы методов и конструкторов, написанных в этом же коде</summary>
    (string, Dictionary<string, string>)? Calls(SyntaxNode n)
    {
        string name = null; var refs = new Dictionary<string, string>();
        foreach (var c in n.DescendantNodesAndSelf(x => x is not AnonymousFunctionExpressionSyntax and not BlockSyntax))
        {
            if (c is not InvocationExpressionSyntax and not BaseObjectCreationExpressionSyntax) continue;
            if (m.GetSymbolInfo(c).Symbol is not IMethodSymbol s || s.DeclaringSyntaxReferences.Length == 0 || s.IsImplicitlyDeclared) continue;
            if (s.DeclaringSyntaxReferences[0].GetSyntax() is not (BaseMethodDeclarationSyntax or LocalFunctionStatementSyntax)) continue;
            if (s.IsAbstract && s.ContainingType.TypeKind != TypeKind.Interface && s.ContainingType.TypeKind != TypeKind.Class) continue;
            name ??= s.MethodKind == MethodKind.Constructor ? "new " + s.ContainingType.Name : s.Name;
            var args = c is InvocationExpressionSyntax i ? i.ArgumentList : ((BaseObjectCreationExpressionSyntax)c).ArgumentList;
            if (args == null) continue;
            for (int k = 0; k < args.Arguments.Count && k < s.Parameters.Length; k++)
                if (s.Parameters[k].RefKind != RefKind.None)
                    refs[s.Parameters[k].Name] = args.Arguments[k].Expression switch { IdentifierNameSyntax id => id.Identifier.Text, DeclarationExpressionSyntax { Designation: SingleVariableDesignationSyntax d } => d.Identifier.Text, _ => "" };
        }
        return name == null ? null : (name, refs);
    }

    // ---------- команды ----------
    List<StatementSyntax> Stmts(IEnumerable<StatementSyntax> src)
    {
        var res = new List<StatementSyntax>();
        foreach (var st in src)
        {
            if (st is LocalFunctionStatementSyntax) { res.Add((StatementSyntax)Visit(st)); continue; }
            res.Add(Mark(st));
            switch (st)
            {
                case ReturnStatementSyntax { Expression: null }: res.Add(E("ret0", st.Span, Before(st))); break;
                case BreakStatementSyntax: res.Add(E("break", st.Span, Before(st), st.Ancestors().First(a => a is SwitchSectionSyntax or WhileStatementSyntax or DoStatementSyntax or ForStatementSyntax or CommonForEachStatementSyntax) is SwitchSectionSyntax ? "switch" : "loop")); break;
                case ContinueStatementSyntax: res.Add(E("continue", st.Span, Before(st))); break;
                case GotoStatementSyntax: res.Add(E("goto", st.Span, Before(st))); break;
                case ThrowStatementSyntax: res.Add(E("throw", st.Span, Before(st))); break;
                case LocalDeclarationStatementSyntax or ExpressionStatementSyntax when Calls(st) is (string name, var refs):
                    res.Add(E("call", st.Span, Before(st), name)); Evs[^1].Refs = refs; break;
            }
            res.Add((StatementSyntax)Visit(st));
            if (st is LocalDeclarationStatementSyntax d) res.Add(E(d.Declaration.Variables.Any(v => v.Initializer != null) ? "decl" : "decl0", st.Span, After(st), string.Join(", ", d.Declaration.Variables.Select(v => v.Identifier.Text))));
            else if (st is ExpressionStatementSyntax) res.Add(E("expr", st.Span, After(st)));
        }
        return res;
    }
    BlockSyntax Body(StatementSyntax s, params StatementSyntax[] pre) => SyntaxFactory.Block(pre.Concat(Stmts(s is BlockSyntax b ? b.Statements : new SyntaxList<StatementSyntax>(s))));

    public override SyntaxNode VisitBlock(BlockSyntax n) => n.WithStatements(SyntaxFactory.List(Stmts(n.Statements)));
    public override SyntaxNode VisitSwitchSection(SwitchSectionSyntax n)
    {
        var sw = (SwitchStatementSyntax)n.Parent;
        var span = TextSpan.FromBounds(n.Labels[0].SpanStart, n.Labels[^1].Span.End);
        return n.WithStatements(SyntaxFactory.List(Stmts(n.Statements).Prepend(E("case", span, Before(sw), n.Labels.Any(l => l is DefaultSwitchLabelSyntax) ? "default" : "case"))));
    }
    public override SyntaxNode VisitSwitchStatement(SwitchStatementSyntax n)
    {
        var t = m.GetTypeInfo(n.Expression).Type;
        var r = (SwitchStatementSyntax)base.VisitSwitchStatement(n);
        return conds && t != null ? r.WithExpression(V("switch", n.Expression.Span, Before(n), n.Expression.ToString(), t, r.Expression)) : r;
    }
    public override SyntaxNode VisitCompilationUnit(CompilationUnitSyntax n)
    {
        var res = new List<MemberDeclarationSyntax>();
        foreach (var x in n.Members)
            if (x is GlobalStatementSyntax g) res.AddRange(Stmts(new[] { g.Statement }).Select(s => (MemberDeclarationSyntax)SyntaxFactory.GlobalStatement(s)));
            else res.Add((MemberDeclarationSyntax)Visit(x));
        return n.WithMembers(SyntaxFactory.List(res));
    }
    public override SyntaxNode VisitLabeledStatement(LabeledStatementSyntax n) => n.WithStatement(n.Statement is LocalDeclarationStatementSyntax ? (StatementSyntax)Visit(n.Statement) : Body(n.Statement, G("Tick")));

    // ---------- условия и циклы ----------
    static bool Declares(SyntaxNode n) => n.DescendantNodesAndSelf().Any(x => x is SingleVariableDesignationSyntax);
    ExpressionSyntax Cond(string kind, ExpressionSyntax c, (string, ITypeSymbol)[] vars)
    {
        var v = (ExpressionSyntax)Visit(c);
        if (!conds || Declares(c) || m.GetConstantValue(c).HasValue) return v;
        return V(kind, c.Span, vars, c.ToString(), m.Compilation.GetSpecialType(SpecialType.System_Boolean), v);
    }
    public override SyntaxNode VisitIfStatement(IfStatementSyntax n)
    {
        var cond = Cond("if", n.Condition, Before(n));
        bool split = conds && Declares(n.Condition);
        var then = split ? Body(n.Statement, E("yes", n.Condition.Span, Inside(n.Statement), n.Condition.ToString())) : Body(n.Statement);
        StatementSyntax no = split ? E("no", n.Condition.Span, Before(n), n.Condition.ToString()) : null;
        ElseClauseSyntax els = null;
        if (n.Else != null)
        {
            var s = n.Else.Statement is IfStatementSyntax ? (StatementSyntax)Visit(n.Else.Statement) : Body(n.Else.Statement);
            els = SyntaxFactory.ElseClause(no != null ? SyntaxFactory.Block(no, s) : s);
        }
        else if (no != null) els = SyntaxFactory.ElseClause(SyntaxFactory.Block(no));
        return SyntaxFactory.IfStatement(cond, then, els);
    }
    public override SyntaxNode VisitWhileStatement(WhileStatementSyntax n) => SyntaxFactory.WhileStatement(Cond("loop", n.Condition, Before(n)), Body(n.Statement, G("Tick")));
    public override SyntaxNode VisitDoStatement(DoStatementSyntax n) => SyntaxFactory.DoStatement(Body(n.Statement, G("Tick")), Cond("loop", n.Condition, Before(n)));
    public override SyntaxNode VisitForStatement(ForStatementSyntax n)
    {
        var body = Inside(n.Statement); var before = Before(n);
        var r = n.WithCondition(n.Condition == null ? null : Cond("loop", n.Condition, body)).WithStatement(Body(n.Statement, G("Tick")));
        if (n.Declaration != null)
            r = r.WithDeclaration(n.Declaration.WithVariables(SyntaxFactory.SeparatedList(n.Declaration.Variables.Select(v =>
            {
                if (v.Initializer == null) return v;
                var val = (ExpressionSyntax)Visit(v.Initializer.Value);
                var t = (m.GetDeclaredSymbol(v) as ILocalSymbol)?.Type;
                return !conds || t == null ? v.WithInitializer(SyntaxFactory.EqualsValueClause(val)) : v.WithInitializer(SyntaxFactory.EqualsValueClause(V("init", n.Declaration.Span, before, v.Identifier.Text, t, val)));
            }))));
        var inc = n.Incrementors.Select(x => (ExpressionSyntax)Visit(x)).ToList();
        if (inc.Count > 0)
        {
            int id = Add("step", TextSpan.FromBounds(n.Incrementors[0].SpanStart, n.Incrementors[^1].Span.End), body);
            inc.Add(SyntaxFactory.ParseExpression($"__T.E({id}, {Arr(body)})"));
        }
        return r.WithIncrementors(SyntaxFactory.SeparatedList(inc));
    }
    public override SyntaxNode VisitForEachStatement(ForEachStatementSyntax n)
        => n.WithExpression((ExpressionSyntax)Visit(n.Expression)).WithStatement(Body(n.Statement, G("Tick"), E("each", TextSpan.FromBounds(n.Type.SpanStart, n.Expression.Span.End), Inside(n.Statement), n.Identifier.Text)));
    public override SyntaxNode VisitCatchClause(CatchClauseSyntax n)
        => n.WithBlock(Body(n.Block, E("catch", TextSpan.FromBounds(n.SpanStart, n.Declaration?.Span.End ?? n.CatchKeyword.Span.End), Inside(n.Block), n.Declaration?.Type.ToString() ?? "Exception")));
    public override SyntaxNode VisitFinallyClause(FinallyClauseSyntax n) => n.WithBlock(Body(n.Block, E("finally", n.FinallyKeyword.Span, Inside(n.Block))));

    public override SyntaxNode VisitReturnStatement(ReturnStatementSyntax n)
    {
        if (n.Expression == null || n.Expression is RefExpressionSyntax) return n;
        var v = (ExpressionSyntax)Visit(n.Expression); var ti = m.GetTypeInfo(n.Expression);
        var t = ti.ConvertedType ?? ti.Type;
        return t == null || t.TypeKind == TypeKind.Error || t.IsAnonymousType || t.IsRefLikeType ? n.WithExpression(v) : n.WithExpression(V("ret", n.Span, Before(n), n.Expression.ToString(), t, v).WithLeadingTrivia(SyntaxFactory.Space));
    }

    // ---------- вход в метод и выход ----------
    BlockSyntax Method(SyntaxNode decl, BlockSyntax body, ArrowExpressionClauseSyntax arrow, IMethodSymbol s, string title, TextSpan head)
    {
        if (s == null) return body;
        if (body != null && body.DescendantNodes(x => x is not LocalFunctionStatementSyntax and not AnonymousFunctionExpressionSyntax).Any(x => x is YieldStatementSyntax)) return SyntaxFactory.Block(body.Statements.Insert(0, G("Enter")));
        (string, ITypeSymbol)[] vars;
        List<StatementSyntax> inner;
        if (body != null) { vars = Vars(body, false, body.OpenBraceToken.Span.End); inner = null; }
        else
        {
            var list = new List<(string, ITypeSymbol)>();
            if (!s.IsStatic && s.MethodKind != MethodKind.LocalFunction) list.Add(("this", s.ContainingType));
            list.AddRange(s.Parameters.Where(p => p.RefKind != RefKind.Out && !p.Type.IsRefLikeType).Select(p => (p.Name, p.Type)));
            vars = list.ToArray(); inner = null;
        }
        var enter = E("enter", head, vars, title);
        Evs[^1].RefParams = s.Parameters.Where(p => p.RefKind != RefKind.None).Select(p => p.Name).ToArray();
        if (body != null) inner = Stmts(body.Statements);
        else
        {
            var e = (ExpressionSyntax)Visit(arrow.Expression);
            inner = new() { Mark(arrow) };
            if (s.ReturnsVoid) { inner.Add(SyntaxFactory.ExpressionStatement(e.WithoutTrivia())); inner.Add(E("expr", arrow.Expression.Span, vars)); }
            else inner.Add(SyntaxFactory.ReturnStatement(V("ret", arrow.Expression.Span, vars, arrow.Expression.ToString(), s.ReturnType, e).WithLeadingTrivia(SyntaxFactory.Space)));
        }
        int leave = Add("leave", head, Array.Empty<(string, ITypeSymbol)>());
        return SyntaxFactory.Block(G("Enter"), enter, SyntaxFactory.TryStatement(SyntaxFactory.Block(inner), default, SyntaxFactory.FinallyClause(SyntaxFactory.Block(SyntaxFactory.ParseStatement($"__T.E({leave}, new object[0]);")))));
    }
    static bool Arrowed(ArrowExpressionClauseSyntax a) => a != null && a.Expression is not ThrowExpressionSyntax and not RefExpressionSyntax;
    static TextSpan Head(SyntaxNode n, SyntaxNode body) => TextSpan.FromBounds(n.SpanStart, Math.Max(n.SpanStart, body.GetFirstToken().GetPreviousToken().Span.End));

    public override SyntaxNode VisitMethodDeclaration(MethodDeclarationSyntax n)
    {
        if (n.Body == null && !Arrowed(n.ExpressionBody)) return n;
        var s = m.GetDeclaredSymbol(n);
        string title = n.Identifier.Text == "Main" ? "Main" : s.IsStatic && s.ContainingType.Name == "Program" ? s.Name : s.ContainingType.Name + "." + s.Name;
        return n.WithBody(Method(n, n.Body, n.ExpressionBody, s, title, Head(n, (SyntaxNode)n.Body ?? n.ExpressionBody))).WithExpressionBody(null).WithSemicolonToken(default);
    }
    public override SyntaxNode VisitLocalFunctionStatement(LocalFunctionStatementSyntax n)
    {
        if (n.Body == null && !Arrowed(n.ExpressionBody)) return n;
        var s = m.GetDeclaredSymbol(n) as IMethodSymbol;
        return n.WithBody(Method(n, n.Body, n.ExpressionBody, s, n.Identifier.Text, Head(n, (SyntaxNode)n.Body ?? n.ExpressionBody))).WithExpressionBody(null).WithSemicolonToken(default);
    }
    public override SyntaxNode VisitConstructorDeclaration(ConstructorDeclarationSyntax n)
    {
        if (n.Body == null || n.Modifiers.Any(SyntaxKind.StaticKeyword)) return n;
        return n.WithBody(Method(n, n.Body, null, m.GetDeclaredSymbol(n), "new " + n.Identifier.Text, Head(n, n.Body)));
    }
    public override SyntaxNode VisitAccessorDeclaration(AccessorDeclarationSyntax n)
    {
        if (n.Body == null && !Arrowed(n.ExpressionBody)) return n;
        var s = m.GetDeclaredSymbol(n); var p = s?.AssociatedSymbol;
        return n.WithBody(Method(n, n.Body, n.ExpressionBody, s, (p?.ContainingType.Name + "." + p?.Name) + "." + n.Keyword.Text, n.Keyword.Span)).WithExpressionBody(null).WithSemicolonToken(default);
    }
    public override SyntaxNode VisitOperatorDeclaration(OperatorDeclarationSyntax n) => n;
    public override SyntaxNode VisitDestructorDeclaration(DestructorDeclarationSyntax n) => n;
}
