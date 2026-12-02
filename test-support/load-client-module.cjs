const { rollup } = require("rollup");
const { nodeResolve } = require("@rollup/plugin-node-resolve");
const commonjs = require("@rollup/plugin-commonjs");

module.exports = async function loadClientModule(input) {
  const bundle = await rollup({ input, plugins: [nodeResolve(), commonjs()] });
  try {
    const { output } = await bundle.generate({ format: "es", inlineDynamicImports: true });
    return await import("data:text/javascript;base64," + Buffer.from(output[0].code).toString("base64"));
  } finally {
    await bundle.close();
  }
};
