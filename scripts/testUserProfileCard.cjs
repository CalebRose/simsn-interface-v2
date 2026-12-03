/* eslint-env node */
/* eslint-disable react/prop-types */

const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { test } = require("node:test");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const ts = require("typescript");

const source = readFileSync("src/components/Common/UserProfileCard.tsx", "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2020,
    jsx: ts.JsxEmit.React,
    esModuleInterop: true,
  },
}).outputText;

let currentUser;
let userMap;
const mocks = {
  "react-router-dom": {
    useNavigate: () => () => {},
    Link: ({ children }) => React.createElement("a", null, children),
  },
  "../../context/AuthContext": { useAuthStore: () => ({ currentUser }) },
  "../../context/ForumContext": {
    useForumStore: () => ({
      userMap,
      getOrFetchUserById: () => Promise.resolve(null),
      getOrFetchUserActivity: () => Promise.resolve({ threads: [], posts: [] }),
    }),
  },
  "../../_design/Modal": {
    Modal: ({ isOpen, children }) => isOpen ? React.createElement("div", null, children) : null,
  },
  "../../_design/Typography": {
    Text: ({ children }) => React.createElement("span", null, children),
  },
  "../../_design/Buttons": {
    Button: ({ children }) => React.createElement("button", null, children),
  },
  "../../_constants/routes": { default: { USER: "/user/:username" } },
};
const exportsObject = {};
new Function("require", "exports", compiled)(
  (id) => mocks[id] || require(id),
  exportsObject,
);

function renderCard(uid) {
  return renderToStaticMarkup(
    React.createElement(
      exportsObject.UserProfileCard,
      { uid, username: "Profile user", openModalOnMount: true },
      "Open profile",
    ),
  );
}

test("own card reflects the current selected title, including when cleared", () => {
  userMap = { own: { id: "own", selectedTitle: "Old title" } };
  currentUser = { id: "own", selectedTitle: "New title" };
  let markup = renderCard("own");
  assert.match(markup, /New title/);
  assert.doesNotMatch(markup, /Old title/);

  currentUser = { id: "own", selectedTitle: null };
  markup = renderCard("own");
  assert.doesNotMatch(markup, /Old title|New title/);
});

test("another user's card displays their selected title", () => {
  currentUser = { id: "own", selectedTitle: "My title" };
  userMap = { other: { id: "other", selectedTitle: "Their title" } };
  const markup = renderCard("other");
  assert.match(markup, /Their title/);
  assert.doesNotMatch(markup, /My title/);
});
