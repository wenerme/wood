#!/usr/bin/env python3
"""Check native Blood workspace graph (including test edges) for library isolation."""
import re
import sys
from pathlib import PurePosixPath

LINE = re.compile(r"^([\w.-]+) \(([^()]+)\)(?:: (.*))?$")

def violations(graph):
    packages = {}
    for line in graph.splitlines():
        if not line.strip():
            continue
        match = LINE.fullmatch(line)
        if not match:
            raise ValueError(f"Unrecognized package graph line: {line}")
        name, path, dependencies = match.groups()
        if name in packages:
            raise ValueError(f"Duplicate package in graph: {name}")
        deps = re.findall(r"[\w.-]+", (dependencies or "").replace("[test:", ""))
        packages[name] = (PurePosixPath(path), deps)
    errors = []
    for name, (path, _) in packages.items():
        if not path.parts or path.parts[0] != "pkg" or "internal" in path.parts:
            continue
        if not name.startswith("wood."):
            errors.append(f"public package {name} must use wood.* namespace")
        stack = [name]
        seen = set()
        while stack:
            dep = stack.pop()
            if dep in seen:
                continue
            seen.add(dep)
            if dep not in packages:
                continue  # external dependencies aren't workspace-internal
            dep_path, dep_edges = packages[dep]
            if dep_path.parts and dep_path.parts[0] == "internal":
                errors.append(f"public package {name} reaches internal {dep} ({dep_path})")
            stack += dep_edges
    # Native transport dependencies stay beyond portable request, schema,
    # command and browser boundaries, even when reached transitively.
    host_only = {"wood.req.http", "http", "tls", "tls.io"}
    for name in packages:
        portable = name.startswith(("wood.api.", "wood.cli.", "wood.query.", "wood.lang.")) or name == "wood.peg" or name.startswith("wood.peg.") or name in {
            "wood.req", "wood.service", "wood.service.remote", "wood.config",
            "common.woctl", "wood.examples.woctl_browser",
        }
        if not portable:
            continue
        stack = [name]
        seen = set()
        while stack:
            dep = stack.pop()
            if dep in seen:
                continue
            seen.add(dep)
            if dep in host_only:
                errors.append(f"portable package {name} reaches native HTTP dependency {dep}")
            if dep in packages:
                stack += packages[dep][1]
    # Query evaluation remains usable without any text parser or generator.
    for name in ("wood.query.expr", "wood.query.eval", "wood.query.doc"):
        stack = [name]
        seen = set()
        while stack:
            dep = stack.pop()
            if dep in seen:
                continue
            seen.add(dep)
            if dep == "wood.peg" or dep.startswith(("wood.peg.", "wood.lang.")):
                errors.append(f"query foundation {name} reaches language infrastructure {dep}")
            if dep in packages:
                stack += packages[dep][1]
    return errors

def self_test():
    assert not violations("common (internal/common): wood.a\nwood.a (pkg/a)\nwood.app.woody (apps/woody): common, wood.a")
    assert violations("common (internal/common)\nwood.a (pkg/a): [test: common]")
    assert violations("common (internal/common)\nwood.a (pkg/a): wood.b\nwood.b (pkg/b): common")
    assert violations("other (pkg/other)")
    assert not violations("wood.a (pkg/a): detail\ndetail (pkg/a/internal/detail)")
    assert violations("wood.a (pkg/a): detail\ndetail (pkg/a/internal/detail): common\ncommon (internal/common)")
    assert violations("wood.req (pkg/req): wood.req.http\nwood.req.http (pkg/req/http): http")
    assert violations("common.woctl (internal/common/woctl): http")
    assert not violations("wood.req (pkg/req)\nwood.req.http (pkg/req/http): wood.req, http\nwood.app.woctl (apps/woctl): wood.req.http")
    assert violations("wood.query.eval (pkg/query/eval): wood.peg\nwood.peg (pkg/peg)")
    assert not violations("wood.query.expr (pkg/query/expr)\nwood.query.eval (pkg/query/eval): wood.query.expr")
    print("Package boundary self-tests passed")

if __name__ == "__main__":
    if sys.argv[1:] == ["--self-test"]:
        self_test()
    else:
        errors = violations(sys.stdin.read())
        if errors:
            raise SystemExit("\n".join(errors))
        print("Package boundaries passed")
