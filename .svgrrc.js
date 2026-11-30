// Copilot resolved issue with SVG files on dark mode.
// Lets icons take their colour from the `color` prop instead of hard-coded black.
module.exports = {
  replaceAttrValues: { black: "currentColor" },
};
