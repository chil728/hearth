import stylelint from "stylelint";
import config from "../../config/stylelint.config.mjs";

// Load the ESM default explicitly, including on Node versions that expose
// a namespace object to synchronous config loaders on Windows.
const { report, errored } = await stylelint.lint({
  config,
  files: ["src/components/ui/**/*.css"],
  formatter: "string",
});
if (report) process.stdout.write(report);
if (errored) process.exitCode = 1;
