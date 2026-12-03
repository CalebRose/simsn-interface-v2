/* eslint-env node */
/* eslint-disable react/prop-types */
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { test } = require("node:test");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const ts = require("typescript");

function loadTypeScript(path, modules = {}) {
  const compiled = ts.transpileModule(readFileSync(path, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      jsx: ts.JsxEmit.ReactJSX,
    },
  }).outputText;
  const exports = {};
  new Function("require", "exports", compiled)((name) => {
    if (name in modules) return modules[name];
    return require(name);
  }, exports);
  return exports;
}

const { CollegeLineup, ProfessionalLineup } = loadTypeScript("src/models/hockeyModels.ts");
const { Slider } = loadTypeScript("src/components/Common/Slider.tsx", {
  "../../_design/Typography": { Text: ({ children }) => React.createElement("span", null, children) },
});
let sliderProps;
const { HockeyLineBlock } = loadTypeScript(
  "src/components/Gameplan/HockeyLineups/HockeyLineBlock.tsx",
  {
    "../../../_design/Typography": { Text: ({ children }) => React.createElement("span", null, children) },
    "../../../_design/Inputs": { Input: () => null },
    "../../../_constants/constants": {
      DefendingGoalZone: "Defending Goal Zone",
      LineupG1: "Goalies 1",
      LineupG2: "Goalies 2",
    },
    "./lineupHelper": { getZoneInputList: () => [] },
    "./HockeyLineTable": { HockeyLineTable: () => null },
    "../../Common/Slider": {
      default: (props) => {
        sliderProps = props;
        return null;
      },
    },
  },
);

function renderLine(lineup, overrides = {}) {
  sliderProps = undefined;
  const changes = [];
  const markup = renderToStaticMarkup(React.createElement(HockeyLineBlock, {
    lineCategory: "Goalies 1",
    lineIdx: 5,
    lineup,
    rosterMap: {},
    rosterOptions: {},
    zoneCategory: "Defending Goal Zone",
    league: "CHL",
    ChangeLineupValue: (...args) => changes.push(args),
    ChangePlayerInput: () => {},
    activatePlayer: () => {},
    ...overrides,
  }));
  return { sliderProps, changes, markup };
}

test("goalie preferences update and survive lineup reconstruction for both leagues", () => {
  for (const Lineup of [CollegeLineup, ProfessionalLineup]) {
    for (const value of [0, 100]) {
      const lineup = new Lineup({ ID: 1, LineType: 3, GoalieCounterPreference: value });
      const result = renderLine(lineup);
      assert.equal(result.sliderProps.value, value);
      assert.equal(result.sliderProps.min, 0);
      assert.equal(result.sliderProps.max, 100);
      assert.match(result.markup, /0: Cover puck/);
      assert.match(result.markup, /100: Pass puck/);
      result.sliderProps.onChange({ target: { name: "GoalieCounterPreference", value: String(100 - value) } });
      assert.deepEqual(result.changes, [[100 - value, "GoalieCounterPreference", 5]]);
      const updated = new Lineup({ ...lineup, GoalieCounterPreference: result.changes[0][0] });
      assert.equal(JSON.parse(JSON.stringify(updated)).GoalieCounterPreference, 100 - value);
    }
  }
});

test("legacy lineups remain unset until edited and read-only controls are disabled", () => {
  const lineup = new CollegeLineup({ LineType: 3 });
  const result = renderLine(lineup, { canModify: false, lineCategory: "Goalies 2" });
  assert.equal(result.sliderProps.value, 0);
  assert.equal(result.sliderProps.disabled, true);
  assert.match(result.markup, /Not set/);
  assert.equal(JSON.stringify(lineup).includes("GoalieCounterPreference"), false);
});

test("skater and unloaded lineups do not show a goalie preference", () => {
  assert.equal(renderLine({ LineType: 1 }, { lineCategory: "Forwards 1" }).sliderProps, undefined);
  assert.equal(renderLine({}).sliderProps, undefined);
});

test("the slider exposes named, bounded, disabled controls", () => {
  const markup = renderToStaticMarkup(React.createElement(Slider, {
    name: "GoalieCounterPreference",
    label: "Goalies 1 Counter Preference",
    value: 100,
    onChange: () => {},
    min: 0,
    max: 100,
    disabled: true,
  }));
  assert.match(markup, /aria-label="Goalies 1 Counter Preference value"/);
  assert.match(markup, /type="range"[^>]*aria-label="Goalies 1 Counter Preference"[^>]*min="0"[^>]*max="100"[^>]*disabled/);
});
