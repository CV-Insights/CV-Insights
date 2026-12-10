const test = require("node:test");
const assert = require("node:assert/strict");
const { analyzeResume } = require("../src/services/resumeAnalysisService");

test("matches resume skills against recognized job keywords", () => {
  const result = analyzeResume(
    "Built React and Node.js applications with SQL databases. Used React across products.",
    "Seeking React, Node.js, SQL, and AWS experience."
  );

  assert.deepEqual(result.matchedKeywords, ["node.js", "react", "sql"]);
  assert.deepEqual(result.missingKeywords, ["aws"]);
  assert.equal(
    result.scoreBreakdown.find((factor) => factor.key === "jobMatch").score,
    75
  );
  assert.equal(
    result.score,
    Math.round(
      result.scoreBreakdown.reduce(
        (total, factor) => total + factor.score * factor.weight,
        0
      ) / result.scoreBreakdown.reduce((total, factor) => total + factor.weight, 0)
    )
  );
});

test("returns zero when no recognized job keywords match", () => {
  const result = analyzeResume(
    "Managed customer support and delivery operations.",
    "Seeking Python, Kubernetes, and AWS experience."
  );

  assert.equal(result.score, 0);
  assert.equal(result.matchedKeywords.length, 0);
  assert.deepEqual(result.missingKeywords, ["aws", "kubernetes", "python"]);
});

test("extracts repeated non-dictionary terms as keyword candidates", () => {
  const result = analyzeResume(
    "Terraform deployment work. Terraform modules. Kubernetes rollout.",
    "Terraform deployment skills. Terraform infrastructure experience."
  );

  assert.ok(result.resumeKeywords.includes("terraform"));
  assert.ok(result.jobKeywords.includes("terraform"));
  assert.ok(result.matchedKeywords.includes("terraform"));
});

test("scores explicit experience and education requirements and normalizes weights", () => {
  const result = analyzeResume(
    "Professional Summary\nWork Experience\n5 years of experience\nEducation: Bachelor's degree\nSkills\n- Improved service speed by 25%",
    "Required: 3+ years of experience. Bachelor's degree required. Seeking Python."
  );

  const factors = Object.fromEntries(
    result.scoreBreakdown.map((factor) => [factor.key, factor])
  );

  assert.equal(factors.experience.score, 100);
  assert.equal(factors.education.score, 100);
  assert.equal(
    result.scoreBreakdown.reduce((total, factor) => total + factor.weight, 0),
    100
  );
});

test("does not score unspecified experience or education against the resume", () => {
  const result = analyzeResume(
    "Professional Summary\nWork Experience\nSkills",
    "Seeking Python and SQL skills."
  );

  assert.deepEqual(
    result.scoreBreakdown.map((factor) => factor.key),
    ["jobMatch", "structure"]
  );
  assert.equal(
    result.scoreBreakdown.reduce((total, factor) => total + factor.weight, 0),
    100
  );
});

test("gives no experience credit when the job requires years not stated in the resume", () => {
  const result = analyzeResume(
    "Built applications with Python and SQL.",
    "Required: at least 5 years of experience with Python and SQL."
  );

  assert.equal(
    result.scoreBreakdown.find((factor) => factor.key === "experience").score,
    0
  );
});

test("includes resume structure in the overall score beyond keyword coverage", () => {
  const minimal = analyzeResume("React developer", "Seeking React and SQL.");
  const structured = analyzeResume(
    "Professional Summary\nWork Experience\nEducation\nSkills: React\n• Improved output by 25%",
    "Seeking React and SQL."
  );

  assert.equal(
    minimal.scoreBreakdown.find((factor) => factor.key === "jobMatch").score,
    structured.scoreBreakdown.find((factor) => factor.key === "jobMatch").score
  );
  assert.ok(structured.score > minimal.score);
});

test("does not treat an explicitly optional degree as a requirement", () => {
  const result = analyzeResume(
    "Built services with Node.js.",
    "Bachelor's degree not required. Seeking Node.js."
  );

  assert.ok(
    result.scoreBreakdown.every((factor) => factor.key !== "education")
  );
});
