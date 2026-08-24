/**
 * Toy module for this test target. Its only purpose is to give the SDD
 * workflow (spec-creator -> implementation-planner -> run-plan -> implementer
 * -> plan-verifier/architecture-reviewer) something small and real to work
 * against during install/update/rollback rehearsal.
 */
export function greet(name) {
  if (!name || typeof name !== "string") {
    throw new TypeError("greet(name) requires a non-empty string");
  }
  return `Hello, ${name}!`;
}
