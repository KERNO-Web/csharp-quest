using System;
using System.Collections.Generic;
using System.Linq;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.CSharp.Syntax;

// Подсказки редактора: ошибки на лету, исправление опечаток, автодополнение, описание под курсором, параметры метода.

public class Mark { public int s { get; set; } public int e { get; set; } public string k { get; set; } }
public class CheckResult { public List<Diag> diags { get; set; } public List<Mark> marks { get; set; } }
public class Item { public string l { get; set; } public string k { get; set; } public string d { get; set; } public string o { get; set; } public int r { get; set; } public int n { get; set; } }
public class CompleteResult { public int from { get; set; } public bool dot { get; set; } public List<Item> items { get; set; } }
public class HoverResult { public int s { get; set; } public int e { get; set; } public string k { get; set; } public string text { get; set; } public string name { get; set; } public string owner { get; set; } public string type { get; set; } public bool mine { get; set; } }
public class SignItem { public string ret { get; set; } public List<string> ps { get; set; } }
public class SignResult { public string name { get; set; } public string owner { get; set; } public int active { get; set; } public List<SignItem> items { get; set; } }

static class Ide
{
    static readonly SymbolDisplayFormat F = SymbolDisplayFormat.MinimallyQualifiedFormat;
    static string T(ITypeSymbol t) => t?.WithNullableAnnotation(NullableAnnotation.None).ToDisplayString(F) ?? "";
    static bool Mine(ISymbol s) => s.Locations.Any(l => l.SourceTree?.FilePath == "main.cs");
    static bool Hidden(ISymbol s) => s.Name.StartsWith("__") || s.Name.StartsWith("<") || !s.CanBeReferencedByName;

    static string Kind(ISymbol s) => s switch
    {
        ILocalSymbol { IsConst: true } => "const", ILocalSymbol => "local", IParameterSymbol => "param",
        IFieldSymbol f when f.ContainingType?.TypeKind == TypeKind.Enum => "value", IFieldSymbol { IsConst: true } => "const", IFieldSymbol => "field",
        IPropertySymbol => "prop", IMethodSymbol { MethodKind: MethodKind.Constructor } => "ctor", IMethodSymbol => "method", IEventSymbol => "event", INamespaceSymbol => "namespace",
        INamedTypeSymbol t => t.TypeKind switch { TypeKind.Struct => "struct", TypeKind.Interface => "interface", TypeKind.Enum => "enum", _ => "class" },
        ITypeParameterSymbol => "class", _ => "other"
    };
    static string Ps(IMethodSymbol m) => string.Join(", ", m.Parameters.Select(P));
    static string P(IParameterSymbol p) => (p.RefKind switch { RefKind.Ref => "ref ", RefKind.Out => "out ", RefKind.In => "in ", _ => "" }) + (p.IsParams ? "params " : "") + T(p.Type) + " " + p.Name;
    static string Text(ISymbol s) => s switch
    {
        ILocalSymbol l => T(l.Type) + " " + l.Name, IParameterSymbol p => P(p),
        IFieldSymbol f when f.ContainingType?.TypeKind == TypeKind.Enum => f.ContainingType.Name + "." + f.Name,
        IFieldSymbol f => T(f.Type) + " " + f.Name,
        IPropertySymbol { IsIndexer: true } p => T(p.Type) + " this[" + string.Join(", ", p.Parameters.Select(P)) + "]",
        IPropertySymbol p => T(p.Type) + " " + p.Name + " {" + (p.GetMethod != null ? " get;" : "") + (p.SetMethod is { DeclaredAccessibility: Accessibility.Public } ? " set;" : "") + " }",
        IMethodSymbol { MethodKind: MethodKind.Constructor } m => m.ContainingType.Name + "(" + Ps(m) + ")",
        IMethodSymbol m => (m.ReturnsVoid ? "void" : T(m.ReturnType)) + " " + m.Name + "(" + Ps(m) + ")",
        INamedTypeSymbol t => T(t), _ => s.Name
    };

    // ---------- опечатки ----------
    static readonly string[] Words = "int string bool double char decimal long float object var void class struct enum interface namespace using static public private protected new return if else for foreach while do switch case break continue default true false null this base abstract virtual override sealed readonly const try catch finally throw ref out in is as get set".Split(' ');
    static int Dist(string a, string b)
    {
        a = a.ToLowerInvariant(); b = b.ToLowerInvariant();
        var d = new int[a.Length + 1, b.Length + 1];
        for (int i = 0; i <= a.Length; i++) d[i, 0] = i;
        for (int j = 0; j <= b.Length; j++) d[0, j] = j;
        for (int i = 1; i <= a.Length; i++) for (int j = 1; j <= b.Length; j++)
        {
            d[i, j] = Math.Min(Math.Min(d[i - 1, j] + 1, d[i, j - 1] + 1), d[i - 1, j - 1] + (a[i - 1] == b[j - 1] ? 0 : 1));
            if (i > 1 && j > 1 && a[i - 1] == b[j - 2] && a[i - 2] == b[j - 1]) d[i, j] = Math.Min(d[i, j], d[i - 2, j - 2] + 1);
        }
        return d[a.Length, b.Length];
    }
    /// <summary>На что похоже неизвестное слово: сначала свои имена, потом частые, потом все остальные</summary>
    public static string Closest(SemanticModel m, Diagnostic d)
    {
        if (d.Id is not ("CS0103" or "CS0246" or "CS0117" or "CS1061" or "CS0426" or "CS0234")) return null;
        var root = m.SyntaxTree.GetRoot();
        var tok = root.FindToken(d.Location.SourceSpan.Start);
        var node = root.FindNode(d.Location.SourceSpan, getInnermostNodeForTie: true);
        if (node is not SimpleNameSyntax name) name = tok.Parent as SimpleNameSyntax;
        if (name == null) return null;
        IEnumerable<ISymbol> all; bool words = false;
        if (name.Parent is MemberAccessExpressionSyntax ma && ma.Name == name)
        {
            var left = m.GetSymbolInfo(ma.Expression).Symbol;
            INamespaceOrTypeSymbol box = left as INamespaceOrTypeSymbol ?? m.GetTypeInfo(ma.Expression).Type;
            if (box == null) return null;
            bool st = left is INamespaceOrTypeSymbol;
            all = m.LookupSymbols(name.SpanStart, box, includeReducedExtensionMethods: true).Where(s => s is INamespaceOrTypeSymbol || s.IsStatic == st);
        }
        else { all = m.LookupSymbols(name.SpanStart); words = true; }
        string text = name.Identifier.Text; int max = text.Length <= 3 ? 1 : text.Length <= 6 ? 2 : 3;
        var best = all.Where(s => !Hidden(s) && s is not INamespaceSymbol).Select(s => (s.Name, rank: Mine(s) ? 0 : Common.Contains(s.Name) ? 1 : 2))
            .Concat(words ? Words.Select(w => (Name: w, rank: 0)) : Array.Empty<(string, int)>())
            .Where(c => Math.Abs(c.Name.Length - text.Length) <= max && c.Name != text)
            .Select(c => (c.Name, d: Dist(text, c.Name), c.rank)).Where(c => c.d <= (c.rank == 2 ? Math.Min(1, max) : max))
            .OrderBy(c => c.d).ThenBy(c => c.rank).ThenBy(c => c.Name.Length).FirstOrDefault();
        return best.Name;
    }

    // ---------- раскраска по смыслу ----------
    public static List<Mark> Marks(SemanticModel m)
    {
        var res = new List<Mark>();
        foreach (var t in m.SyntaxTree.GetRoot().DescendantTokens())
        {
            if (!t.IsKind(SyntaxKind.IdentifierToken) || t.Span.IsEmpty || t.Text == "var") continue;
            var s = t.Parent is SimpleNameSyntax n ? m.GetSymbolInfo(n).Symbol ?? m.GetSymbolInfo(n).CandidateSymbols.FirstOrDefault() : m.GetDeclaredSymbol(t.Parent);
            string k = s switch { IMethodSymbol { MethodKind: MethodKind.Constructor } => "t", IMethodSymbol => "m", ITypeSymbol => "t", ILocalSymbol or IParameterSymbol => "v", _ => null };
            if (k != null) res.Add(new Mark { s = t.SpanStart, e = t.Span.End, k = k });
        }
        return res;
    }

    // ---------- автодополнение ----------
    static readonly HashSet<string> Common = new("Console Math List Dictionary Random Exception StringBuilder Convert Array DateTime TimeSpan Queue Stack HashSet String Object Func Action ArgumentException ArgumentNullException ArgumentOutOfRangeException InvalidOperationException FormatException IndexOutOfRangeException NullReferenceException DivideByZeroException InvalidCastException KeyNotFoundException OverflowException NotImplementedException IComparable IEnumerable IDisposable IEquatable KeyValuePair HashCode Environment Enum WriteLine ReadLine Write ReadKey Clear Length Count Add Remove RemoveAt Contains Insert Sort Reverse IndexOf Substring Replace Split Trim ToUpper ToLower ToString Join IsNullOrEmpty IsNullOrWhiteSpace StartsWith EndsWith Format Parse TryParse Max Min Abs Sqrt Pow Round Floor Ceiling PI Next NextDouble Message GetType Equals GetHashCode CompareTo ContainsKey TryGetValue Keys Values Key Value Append Push Pop Peek Enqueue Dequeue Resize Copy Clone Empty Compare Sum Average Where Select First FirstOrDefault Any All OrderBy OrderByDescending ToList ToArray".Split(' '));

    public static CompleteResult Complete(SemanticModel m, int pos)
    {
        var root = m.SyntaxTree.GetRoot(); var text = m.SyntaxTree.GetText().ToString();
        pos = Math.Min(pos, text.Length);
        int from = pos; while (from > 0 && (char.IsLetterOrDigit(text[from - 1]) || text[from - 1] == '_')) from--;
        var empty = new CompleteResult { from = from, items = new() };
        if (from < pos && char.IsDigit(text[from])) return empty;
        var triv = root.FindTrivia(Math.Max(0, pos - 1));
        if (triv.IsKind(SyntaxKind.SingleLineCommentTrivia) || triv.IsKind(SyntaxKind.MultiLineCommentTrivia)) return empty;
        var at = root.FindToken(Math.Max(0, pos - 1));
        if (at.Kind() is SyntaxKind.StringLiteralToken or SyntaxKind.CharacterLiteralToken or SyntaxKind.InterpolatedStringTextToken or SyntaxKind.InterpolatedStringStartToken && at.SpanStart < pos && pos <= at.Span.End && !(pos == at.Span.End && at.Kind() is SyntaxKind.StringLiteralToken && at.Text.Length > 1 && at.Text[^1] == '"')) return empty;
        var cur = root.FindToken(Math.Min(from, Math.Max(0, text.Length - 1)));
        // придумываешь имя — подсказывать нечего
        if (from < pos && cur.SpanStart == from && cur.Parent is VariableDeclaratorSyntax or ParameterSyntax or MethodDeclarationSyntax or BaseTypeDeclarationSyntax or LocalFunctionStatementSyntax or PropertyDeclarationSyntax or ForEachStatementSyntax or SingleVariableDesignationSyntax or EnumMemberDeclarationSyntax or ConstructorDeclarationSyntax && cur.IsKind(SyntaxKind.IdentifierToken)) return empty;

        int q = from - 1; while (q >= 0 && char.IsWhiteSpace(text[q])) q--;
        IEnumerable<ISymbol> found; bool dot = q >= 0 && text[q] == '.', onlyTypes = false;
        if (dot)
        {
            var p = root.FindToken(q).Parent;
            SyntaxNode left = p switch { MemberAccessExpressionSyntax a => a.Expression, QualifiedNameSyntax a => a.Left, MemberBindingExpressionSyntax b => b.Ancestors().OfType<ConditionalAccessExpressionSyntax>().FirstOrDefault()?.Expression, _ => null };
            if (left == null) return empty;
            var si = m.GetSymbolInfo(left); var sym = si.Symbol ?? si.CandidateSymbols.FirstOrDefault();
            var type = m.GetTypeInfo(left).Type;
            if (sym is INamespaceSymbol ns) found = m.LookupNamespacesAndTypes(from, ns);
            else if (sym is INamedTypeSymbol nt) found = m.LookupSymbols(from, nt).Where(s => s.IsStatic || s is ITypeSymbol);
            else if (type != null && type.TypeKind != TypeKind.Error) found = m.LookupSymbols(from, type, includeReducedExtensionMethods: type.SpecialType != SpecialType.System_String).Where(s => !s.IsStatic && s is not ITypeSymbol);
            else return empty;
        }
        else
        {
            var prev = q >= 0 ? root.FindToken(q) : default;
            onlyTypes = prev.IsKind(SyntaxKind.NewKeyword);
            if (prev.IsKind(SyntaxKind.NamespaceKeyword) || prev.IsKind(SyntaxKind.ClassKeyword) || prev.IsKind(SyntaxKind.StructKeyword) || prev.IsKind(SyntaxKind.EnumKeyword) || prev.IsKind(SyntaxKind.InterfaceKeyword)) return empty;
            if (prev.IsKind(SyntaxKind.UsingKeyword)) found = m.LookupNamespacesAndTypes(from).OfType<INamespaceSymbol>();
            else found = m.LookupSymbols(from);
        }
        string word = text.Substring(from, pos - from);
        var items = found.Where(s => !Hidden(s) && (!onlyTypes || s is INamedTypeSymbol { IsAbstract: false, IsStatic: false })
                && !(dot && s is IMethodSymbol { MethodKind: not (MethodKind.Ordinary or MethodKind.ReducedExtension) })
                && s.GetAttributes().All(a => a.AttributeClass?.Name is not ("ObsoleteAttribute" or "EditorBrowsableAttribute")))
            .GroupBy(s => s.Name).Select(g =>
            {
                // из многих вариантов метода показываем самый понятный: с текстом или целым числом
                var s = g.FirstOrDefault(Mine) ?? g.OrderBy(x => x is IMethodSymbol { Parameters: { Length: > 0 } ps } ? T(ps[0].Type) is "string" ? 0 : T(ps[0].Type) is "int" ? 1 : 3 : 2).ThenBy(x => (x as IMethodSymbol)?.Parameters.Length ?? 0).First();
                int rank = s is ILocalSymbol or IParameterSymbol ? 0 : Mine(s) ? 1 : Common.Contains(s.Name) ? 2 : s is INamespaceSymbol ? 4 : 3;
                return new Item { l = s.Name, k = Kind(s), d = Text(s), o = s.ContainingType?.Name ?? "", r = rank, n = g.Count() };
            })
            .Where(i => i.r < 3 || dot || word.Length >= 3 && i.l.StartsWith(word, StringComparison.OrdinalIgnoreCase) || i.k == "namespace" && word.Length > 0)
            .OrderBy(i => i.r).ThenBy(i => i.l, StringComparer.Ordinal).Take(400).ToList();
        return new CompleteResult { from = from, dot = dot, items = items };
    }

    // ---------- описание под курсором ----------
    public static HoverResult Hover(SemanticModel m, int pos)
    {
        var root = m.SyntaxTree.GetRoot(); if (pos >= root.FullSpan.End) return null;
        var t = root.FindToken(pos); if (!t.Span.Contains(pos)) return null;
        var n = t.Parent; if (n == null) return null;
        var h = new HoverResult { s = t.SpanStart, e = t.Span.End, name = t.Text };
        if (t.IsKind(SyntaxKind.IdentifierToken) && t.Text != "var")
        {
            var si = n is SimpleNameSyntax ? m.GetSymbolInfo(n) : default;
            var s = n is SimpleNameSyntax ? si.Symbol ?? si.CandidateSymbols.FirstOrDefault() : m.GetDeclaredSymbol(n);
            if (s is INamedTypeSymbol && n.Parent is ObjectCreationExpressionSyntax oc && m.GetSymbolInfo(oc).Symbol is IMethodSymbol { IsImplicitlyDeclared: false } c) s = c;
            if (s == null || s.Name.StartsWith("__")) return null;
            h.k = Kind(s); h.text = Text(s); h.owner = s.ContainingType?.Name ?? ""; h.mine = Mine(s);
            h.type = T(s switch { ILocalSymbol l => l.Type, IParameterSymbol p => p.Type, IFieldSymbol f => f.Type, IPropertySymbol p => p.Type, _ => null });
            return h;
        }
        if (n is LiteralExpressionSyntax && m.GetTypeInfo(n).Type is ITypeSymbol lt) { h.k = "literal"; h.type = T(lt); h.text = T(lt); return h; }
        if (t.Text == "var" && m.GetTypeInfo(n).Type is ITypeSymbol vt) { h.k = "var"; h.type = T(vt); h.text = T(vt); return h; }
        return null;
    }

    // ---------- что писать в скобках метода ----------
    public static SignResult Sign(SemanticModel m, int pos)
    {
        var root = m.SyntaxTree.GetRoot(); if (pos <= 0) return null;
        var args = root.FindToken(pos - 1).Parent?.AncestorsAndSelf().OfType<ArgumentListSyntax>()
            .FirstOrDefault(a => a.OpenParenToken.Span.End <= pos && (a.CloseParenToken.IsMissing || pos <= a.CloseParenToken.SpanStart));
        if (args == null) return null;
        IEnumerable<IMethodSymbol> ms = args.Parent switch
        {
            InvocationExpressionSyntax i => m.GetMemberGroup(i.Expression).OfType<IMethodSymbol>(),
            ObjectCreationExpressionSyntax o when m.GetTypeInfo(o).Type is INamedTypeSymbol t => t.InstanceConstructors.Where(c => m.IsAccessible(pos, c)),
            ConstructorInitializerSyntax c => m.GetSymbolInfo(c) is var si && si.Symbol is IMethodSymbol one ? new[] { one } : si.CandidateSymbols.OfType<IMethodSymbol>(),
            _ => Array.Empty<IMethodSymbol>()
        };
        var list = ms.ToList(); if (list.Count == 0) return null;
        int active = args.Arguments.GetSeparators().Count(s => s.SpanStart < pos), have = args.Arguments.Count;
        string[] first = { "string", "int" };
        return new SignResult
        {
            name = list[0].MethodKind == MethodKind.Constructor ? list[0].ContainingType.Name : list[0].Name, owner = list[0].ContainingType?.Name ?? "", active = active,
            items = list.OrderBy(x => x.Parameters.Length < have).ThenBy(x => x.Parameters.Length == 0).ThenBy(x => x.Parameters.Length).ThenBy(x => x.Parameters.Length > 0 && !first.Contains(T(x.Parameters[0].Type)))
                .Take(20).Select(x => new SignItem { ret = x.MethodKind == MethodKind.Constructor ? "" : x.ReturnsVoid ? "void" : T(x.ReturnType), ps = x.Parameters.Select(P).ToList() }).ToList()
        };
    }
}
