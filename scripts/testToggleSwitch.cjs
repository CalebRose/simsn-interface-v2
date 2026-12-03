/* eslint-env node */

const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { test } = require("node:test");
const ts = require("typescript");

const source = readFileSync("src/_design/Inputs.tsx", "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2020,
    jsx: ts.JsxEmit.React,
    esModuleInterop: true,
  },
}).outputText;
const exportsObject = {};
new Function("require", "exports", compiled)(require, exportsObject);

test("the switch uses one labeled native control and forwards its checked value", () => {
  const changes = [];
  const element = exportsObject.ToggleSwitch({
    checked: false,
    onChange: (value) => changes.push(value),
    "aria-label": "Show achievement on forums",
  });
  const [input, track] = element.props.children;
  assert.equal(element.props.onClick, undefined);
  assert.equal(input.type, "input");
  assert.equal(input.props.role, "switch");
  assert.equal(input.props["aria-label"], "Show achievement on forums");
  assert.equal(input.props.checked, false);
  assert.match(track.props.className, /peer-focus-visible:outline/);
  input.props.onChange({ target: { checked: true } });
  assert.deepEqual(changes, [true]);
});

test("disabled switches remain checked and cannot be changed by the native control", () => {
  const element = exportsObject.ToggleSwitch({
    checked: true,
    disabled: true,
    onChange: () => {},
  });
  const [input, track] = element.props.children;
  assert.equal(input.props.checked, true);
  assert.equal(input.props.disabled, true);
  assert.match(track.props.className, /peer-disabled:opacity-50/);
});
