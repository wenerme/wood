#!/usr/bin/env python3
"""Narrow source-first codec generator for all-optional open object DTOs.

The template is reviewed Blood field declarations, not an SDK-to-DTO translator.
Scalar and custom codec helpers are the existing Responses namespace helpers.
"""
import argparse
from dataclasses import dataclass
import hashlib
from pathlib import Path
import re
import sys

STRUCT = re.compile(r"^pub struct ([A-Z][A-Za-z0-9]*) \{$")
FIELD = re.compile(
    r"^    pub ([a-z][a-z0-9_]*):\s*std\.FieldPatch<([A-Za-z0-9_.<>]+)>"
    r"\s*=\s*\.Unchanged(?:\s*// codec: ([A-Za-z0-9_ ]+))?$"
)
EXTENSION = "    pub extensions: wood.api.wire.Extensions = wood.api.wire.Extensions.empty()"
IDENT = re.compile(r"[a-z][a-z0-9_]*")
TYPE = re.compile(r"(?:[A-Za-z][A-Za-z0-9_.]*|Vec<[A-Za-z][A-Za-z0-9_.]*>)")
SCALARS = {
    "str": ("wood.api.wire.field_string", "emit_str"),
    "bool": ("wood.api.wire.field_bool", "emit_bool"),
    "u64": ("wood.api.wire.field_u64", "emit_count"),
    "std.json.Number": ("read_number", "emit_number"),
    "Vec<str>": ("read_strings", "emit_strings"),
}


TARGETS = ("create_request", "input_tokens_details", "output_tokens_details")


@dataclass(frozen=True)
class Field:
    name: str
    type: str
    codec: tuple[str, ...]

    def calls(self) -> tuple[str, str]:
        key = f'"{self.name}"'
        if not self.codec:
            if self.type not in SCALARS:
                raise ValueError(f"{self.name}: explicit codec required for {self.type}")
            read, emit = SCALARS[self.type]
            return f"{read}(v,{key})?", f"{emit}(mut b,{key},x.{self.name})"
        kind, *args = self.codec
        if kind in ("shape", "union"):
            if self.type != "std.json.Value" or len(args) != 1 or args[0] not in ("Object", "Array"):
                raise ValueError(f"{self.name}: {kind} requires DOM field and Object/Array shape")
            shape = "." + args[0]
            return (f"read_{kind}(v,{key},{shape})?",
                    f"emit_{kind}(mut b,{key},x.{self.name},{shape})?")
        if kind in ("custom", "custom_infallible"):
            if len(args) not in (2, 3) or not all(IDENT.fullmatch(x) for x in args[:2]):
                raise ValueError(f"{self.name}: expected custom or custom_infallible read_helper emit_helper [true|false]")
            if len(args) == 3 and args[2] not in ("true", "false"):
                raise ValueError(f"{self.name}: only literal boolean extras are supported")
            extra = "," + args[2] if len(args) == 3 else ""
            suffix = "?" if kind == "custom" else ""
            return f"{args[0]}(v{extra})?", f"{args[1]}(mut b,x.{self.name}{extra}){suffix}"
        raise ValueError(f"{self.name}: unsupported codec {kind}")


def parse_template(text: str):
    lines = text.splitlines()
    starts = [(i, STRUCT.fullmatch(line)) for i, line in enumerate(lines) if STRUCT.fullmatch(line)]
    if len(starts) != 1 or not lines or not re.fullmatch(r"namespace [a-z][a-z0-9_.]*", lines[0]):
        raise ValueError("expected one namespace and one public object struct")
    start, match = starts[0]
    end = next((i for i in range(start + 1, len(lines)) if lines[i] == "}"), None)
    if end is None or lines[end - 1] != EXTENSION:
        raise ValueError("extension default must be the final object member")
    fields = []
    seen = set()
    for line in lines[start + 1:end - 1]:
        m = FIELD.fullmatch(line)
        if not m:
            raise ValueError(f"unsupported field declaration: {line}")
        name, typ, spec = m.groups()
        if name == "extensions" or name in seen or not TYPE.fullmatch(typ):
            raise ValueError(f"invalid or duplicate field {name}")
        seen.add(name)
        field = Field(name, typ, tuple(spec.split()) if spec else ())
        field.calls()  # fail before writing any output
        fields.append(field)
    if not fields:
        raise ValueError("empty object not supported")
    return match[1], fields, "\n".join(line.split(" // codec: ")[0] for line in lines[:end + 1]), "\n".join(lines[end + 1:])


def generate(text: str) -> str:
    name, fields, declaration, trailer = parse_template(text)
    export_schema = "// schema: open-object" in declaration.splitlines()
    if export_schema and any(not ((f.type == "u64" and not f.codec)
                                  or (f.type == "std.json.Value" and f.codec == ("shape", "Object"))) for f in fields):
        raise ValueError("schema export prototype supports only optional u64 or explicit object wire fields")
    snake = re.sub(r"(?<!^)(?=[A-Z])", "_", name).lower()
    keys_fn = snake + "_keys"
    keys = ",".join(f'"{f.name}"' for f in fields)
    read = [f"        {f.name}:{f.calls()[0]}," for f in fields]
    emit = [f"    {f.calls()[1]}" for f in fields]
    error = "wood.api.wire.WireError"
    bad = "std.json.Bad," + error
    digest = hashlib.sha256(text.encode()).hexdigest()
    body = [
        f"priv fn {keys_fn}() -> Vec<str> {{ [{keys}] }}",
        f"pub fn {name}.new() -> {name} {{",
        f"    {name} {{ extensions: wood.api.wire.Extensions.empty() }}",
        "}",
        f"pub fn {name}.from_value(v:std.json.Value)->{name} fails {{{error}}}{{",
        f"    {name}{{",
        *read,
        f"        extensions:wood.api.wire.Extensions.from_object(v,{keys_fn}().view_of())?,",
        "    }",
        "}",
        f"pub fn {name}.decode(text:str)->{name} fails {{{bad}}}{{{name}.from_value(wood.api.wire.parse_object(text)?)?}}",
        f"pub fn {name}.to_value(x:{name})->std.json.Value fails {{{error}}}{{",
        "    let b=std.json.object()",
        *emit,
        f"    x.extensions.merge(b.finish(),{keys_fn}().view_of())?",
        "}",
        f"pub fn {name}.encode(x:{name})->str fails {{{error}}}{{x.to_value()?.encode()}}",
    ]
    if export_schema:
        body.extend([
            "/// Wire schema: extension storage is not a declared member.",
            f"impl std.JsonSchema for {name} {{",
            "    fn json_schema()->std.json.Value {",
            "        let properties=std.json.object()",
        ])
        for i, field in enumerate(fields):
            if field.type == "std.json.Value":
                body.extend([
                    f"        let kinds_{i}=std.buf.new<std.json.Value>()",
                    f'        kinds_{i}.push(.Str{{value:"object"}})',
                    f'        kinds_{i}.push(.Str{{value:"null"}})',
                    f"        let shape_{i}=std.json.object()",
                    f'        shape_{i}.push("type",.List{{items:move kinds_{i}}})',
                    f'        properties.push("{field.name}",shape_{i}.finish())',
                ])
                continue
            body.extend([
                f"        let bound_{i}=std.json.object()",
                f'        bound_{i}.push("maximum",.Number{{value:std.json.Number{{text:std.text.show(std.u64.MAX)}}}})',
                f"        let branches_{i}=std.buf.new<std.json.Value>()",
                f"        branches_{i}.push(std.JsonSchema.json_schema<std.FieldPatch<u64>>())",
                f"        branches_{i}.push(bound_{i}.finish())",
                f"        let count_{i}=std.json.object()",
                f'        count_{i}.push("allOf",.List{{items:move branches_{i}}})',
                f'        properties.push("{field.name}",count_{i}.finish())',
            ])
        body.extend([
            "        let root=std.json.object()",
            '        root.push("type",.Str{value:"object"})',
            '        root.push("properties",properties.finish())',
            '        root.push("additionalProperties",.Bool{value:true})',
            "        root.finish()", "    }", "}",
        ])
    aliases = [
        "// Compatibility aliases use the canonical DTO codec, never a separate schema.",
        f"pub fn {name}.wire(x: {name}) -> std.json.Value fails {{{error}}} {{",
        "    x.to_value()?",
        "}",
        f"pub fn decode_{snake}_value(v: std.json.Value) -> {name} fails {{{error}}} {{",
        f"    {name}.from_value(v)?",
        "}",
        f"pub fn decode_{snake}(text: str) -> {name} fails {{std.json.Bad, {error}}} {{",
        f"    {name}.decode(text)?",
        "}",
    ]
    return (f"// Generated by tools/codec-gen/generate.py; template SHA256 {digest}\n"
            + declaration + "\n" + "\n".join(body) + "\n" + trailer.strip() + "\n\n"
            + "\n".join(aliases) + "\n")


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    here = Path(__file__).resolve().parent
    parser.add_argument("template", type=Path, nargs="?")
    parser.add_argument("output", type=Path, nargs="?")
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args(argv)
    if (args.template is None) != (args.output is None):
        parser.error("provide both template and output, or neither")
    targets = [(args.template, args.output)] if args.template is not None else [
        (here / f"{name}.blood.in", here.parent.parent / f"pkg/api/openai/responses/{name}.blood")
        for name in TARGETS
    ]
    try:
        # Validate all templates before writing any generated artifact.
        rendered = [(out, generate(template.read_text(encoding="utf-8")).encode("utf-8"))
                    for template, out in targets]
        if args.check:
            drift = [str(out) for out, content in rendered if out.read_bytes() != content]
            if drift:
                raise ValueError("generated codec drift: " + ", ".join(drift))
        else:
            for out, content in rendered:
                out.write_bytes(content)
    except (OSError, ValueError) as exc:
        parser.exit(1, f"codec-gen: {exc}\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
