---
name: write-tests
description: Write or fix specs in a NestJS hexagonal API with typed test doubles and no casts. Use when adding or editing a *.spec.ts, a test builder, factory, fake or mock, when covering a use case, handler, controller, mapper, repository or aggregate, or when removing casts from a spec.
---

# Write tests

The repo picks the runner, the doubles (in-memory fakes or typed mocks), the shared test kit and the golden specs. Its `AGENTS.md` and test docs name them; a repo skill or reference may list golden specs to copy. Copy the closest real spec, then adapt it.

## Rules

1. Co-locate `<name>.spec.ts`. One `describe` per class, `it('<result> when <condition>')`.
2. Cover success and every failure branch, plus authorization where the resource is owned. Assert a failure by its code or kind, not its message.
3. Build data with the repo's builders and factories. No large inline literals.
4. Narrow a `Result` with the repo's assertion helper. Never put an expectation inside `if (result.isSuccess)`: the test passes when the branch is skipped.
5. Assert at the boundary: the returned `Result`, the port calls, the stored state, the HTTP response. Not private fields.
6. Time comes from the repo's clock double. No `Date.now` stubs.
7. No casts or `any` to make a double fit. A double implements or extends the port; a typed mock is typed from the real method. Invalid input uses a commented `@ts-expect-error`.

## By layer

- Aggregate or value object: a pure unit spec.
- Use case or handler: the port doubles; assert the `Result`, then the side effects.
- Controller: delegation, metadata and the mapped response. It has no logic, so no logic tests.
- Mapper: field by field, plus invalid input.
- Repository: see `write-repository`.

## Run

`npx agent-run -- <the repo's single-spec command>` while iterating, then `npm run check:agent` once. A pass is one line; a failure is the error block only.
