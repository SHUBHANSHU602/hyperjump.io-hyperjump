import { existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { sources, hasDocs } from "../sources.js";

const normalize = (path) =>
  path.replace(/\/+$/, "") || "/";

export function validateRedirects(redirects, hasPage, isPlaceholder) {
  const targets = new Map(
    Object.entries(redirects).map(([from, to]) => [
      normalize(from),
      normalize(to)
    ])
  );

  const errors = [];
  const warnings = [];

  for (const [from, to] of targets) {
    const visited = new Set([from]);
    let target = to;

    while (targets.has(target) && !visited.has(target)) {
      visited.add(target);
      target = targets.get(target);
    }

    if (visited.has(target)) {
      errors.push(`${from}: redirect cycle at ${target}`);
    } else if (!hasPage(target)) {
      const message = `${from}: redirect destination ${target} does not exist`;

      if (isPlaceholder(target)) {
        warnings.push(`${message} (documentation not available yet)`);
      } else {
        errors.push(message);
      }
    }
  }

  return { errors, warnings };
}

export default function redirectValidator(redirects) {
  return {
    name: "validate-redirects",
    hooks: {
      "astro:build:done": ({ dir, logger }) => {
        const output = fileURLToPath(dir);

        const hasPage = (path) => existsSync(
          join(output, path.slice(1), "index.html")
        );

        const isPlaceholder = (path) => sources.some(
          (source) =>
            path.startsWith(`/${source.repo}/`) &&
            hasPage(`/${source.repo}`) &&
            !hasDocs(source)
        );

        const { errors, warnings } = validateRedirects(
          redirects,
          hasPage,
          isPlaceholder
        );

        for (const warning of warnings) {
          logger.warn(warning);
        }

        if (errors.length > 0) {
          throw new Error(
            "Invalid redirect destinations:\n" +
            errors.join("\n")
          );
        }

        logger.info("Redirect validation complete");
      }
    }
  };
}
