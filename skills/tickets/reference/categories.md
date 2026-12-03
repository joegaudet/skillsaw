# Types of work

Use this file to cut a feature into tickets, or to decide if two units of work are one ticket or
two. The `ticket` skill gives the body, the size and the priority of each ticket.

The examples use an invented product: a notebook app that exports a notebook to a PDF file.

## The order

Tickets follow the contract first. Each ticket is *blocked by* the ticket above it in this
list, when it uses that work.

```text
Data model           the tables, the schema, the migration
  Contract           the API, the events or the interface, with no logic
    Implementation   the logic behind the contract, one ticket for each operation
      Flag rollout   set the flag to on, one ticket for each environment
        UI           the screens that use the contract; they work with test data first
          Teardown   remove the old path after the new path works
```

A decision ticket can be at each level, above the tickets that wait for it. Tests above the
unit level come after the implementation that they test.

A feature uses only some types. Keep the order. A feature with no stored data starts at the
contract.

## Split or bundle

**Split by default.** When a unit of work has two tasks that can land alone, make two tickets.
A reviewer wants three small pull requests, not one large one.

Split when one of these is true:

- The work crosses layers: a contract, its implementation and a UI.
- The work needs more than one main skill (for example a backend skill and a frontend skill).
  Bundle across skills only when the user agrees to one small full-stack change.
- The work crosses teams.
- The work needs more than one feature flag.
- The title joins two different things with "and".

Bundle only when one of these is true:

- The tasks must land together: one is broken without the other. For example, a new field and
  the one place that reads it.
- Each task is very small and they touch one place: for example create and read of one record.

When a bundle is possible, ask the user. Do not decide alone.

## The types

| # | Type | It gives | Split or bundle | It must have | Default size |
|---|------|----------|-----------------|--------------|--------------|
| 1 | Data model | The tables or the schema, the migration, and the code that the build makes from the schema. | One ticket for the schema and its migration. Split a backfill or a large migration. | The schema, the migration and if it can go back, the commands that make the generated code. | 3 |
| 2 | Contract | The API, the events, the messages or the interface, with a stub that compiles and does nothing. The stub can deploy. | One ticket for each contract. No logic. | The shape of each operation, the authorization rules, the stub, the generated clients. | 2 |
| 3 | Implementation | The logic behind one operation of the contract, with its unit tests. | One ticket for each operation. Bundle a create and read pair of one record, after you ask the user. | The operation, the layers that it uses, the unit tests. | 3 for each operation |
| 4 | Event flow | Events between services: first the event definitions and the queues, then the consumers, then the producers. Consumers deploy before producers. | One ticket for the base, one for each consumer, one for each producer. | A feature flag on each consumer and each producer, off by default, with a test for on and for off. | 3 to 5 |
| 5 | Flag rollout | Set one feature flag to on in one environment. | One ticket for each environment. Never staging and production in one ticket. | The flag, the environment, the checks that show it is ready, how to turn it off. | 1 |
| 6 | UI | The screens that use one contract. They work with test data before the backend is there. | Often one ticket for a small screen. Split the data layer, the components and each platform when they are large. | The components that it uses again, the test data, the flag when it replaces a screen, the platforms. | 5; 2 for a change that only shows data that is there |
| 7 | Decision | A decision that stops tickets that you cut now. | One ticket for each decision. | The options with their trade-offs, where the team records the decision (an ADR). | 1 |
| 8 | Integration tests | Tests above the unit level that show the assembled feature works. | One ticket for each flow. | The flow, the test level and the failure that only that level finds, what is real and what is a fake. | 3 |
| 9 | Teardown | Remove the old path, after the new path works. | One ticket for each surface. Never in the feature ticket. | What goes, the ticket that replaces it, the flag of the cut-over. | 1 to 2 |

## Flag rollout: the checks that show a flag is ready

A rollout ticket gives the checks that the person does before the flag is on. Each check must
give the same result for each person. Use one or more:

- **A metric**: a named query and a limit, for example "error rate below 0.5% for 24 hours
  after the deploy".
- **Upstream work is live**: the tickets or pull requests that must be in this environment
  first.
- **A minimum time**: the code must run, with the flag off, for a time (for example 48 hours in
  staging).
- **A person says yes**: the user, or a named owner. This is the minimum for production.

Each rollout ticket also says how to set the flag to off.

## Skills of a type

Put the skills that do the work of each ticket into `## Suggested skills`: the skills of the
host repo for the backend, the frontend and the tests, and these skillsaw skills:

| Type | skillsaw skill |
|------|----------------|
| Decision | `adr` |
| Each build ticket | `code-quality` |
| UI | `walkthrough`, after the screen works |
