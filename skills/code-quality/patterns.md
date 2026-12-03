# Design patterns in the 8 languages

The 22 patterns of [refactoring.guru](https://refactoring.guru/design-patterns), each with the
sign that calls for it and its idiom. Read this file only when a plan or a finding needs a
pattern.

## Rules

- A pattern needs two or more uses now. With one use, write the plain code (Speculative
  Generality in `SKILL.md`, section 7).
- Use the idiom of the language first. In many languages, a pattern is a function, a module,
  a map or a closure, and not a class.
- Name the pattern in a finding only with its sign ("Use when"). Then find an example of the
  idiom in the repo, and cite its path so that the author can copy it.
- "Rare" means that most code has no good use for the pattern. Do not add one with no reason
  in the pull request.

The first idiom column is for TypeScript, JavaScript, Python and Ruby. The second is for Go,
Java, Kotlin, C# and Rust.

## Creational

| Pattern | Use when | TypeScript, JavaScript, Python, Ruby | Go, Java, Kotlin, C#, Rust |
|---|---|---|---|
| Factory Method | The caller must not know which class to build. | A function that returns the object. Python: a `@classmethod` such as `from_row()`. Ruby: a class method such as `.build`. | Go: a `NewX()` function. Java, C#: a static factory method. Kotlin: a `companion object` function. Rust: an associated function such as `X::from_row()`. |
| Abstract Factory | A family of related objects changes together, by backend or by kind. | Rare. One module for each backend, with the same functions. | An interface (Rust: a trait) with one implementation for each family. |
| Builder | An object needs many steps or many optional parts. | An options object, or keyword arguments with defaults. Ruby: a block that configures the object. | Go: functional options. Java, C#: a builder class. Kotlin: named arguments with defaults, or `apply { }`. Rust: a builder struct. |
| Prototype | A new object must start as a copy of an object that exists. | A spread copy or `structuredClone()`. Python: `copy.deepcopy()`. Ruby: `dup`. | Kotlin: `copy()` of a data class. C#: a `with` expression on a record. Rust: `Clone`. Go, Java: a copy function. |
| Singleton | The program needs one shared instance. | A module-level object. Do not write a singleton class. | Kotlin: `object`. Go: a package variable with `sync.Once`. Rust: `OnceLock`. Java, C#: one instance from the dependency container. |

## Structural

| Pattern | Use when | TypeScript, JavaScript, Python, Ruby | Go, Java, Kotlin, C#, Rust |
|---|---|---|---|
| Adapter | An outside API does not match the interface that the code needs. | One client module or class around the API. All callers use it. | A type that implements the interface of the project and holds the outside client. Rust: implement the trait for a wrapper type. |
| Bridge | An abstraction and its implementation change, each on its own. | Rare. Pass the implementation to the constructor. | An interface field in the abstraction. Rare in small code. |
| Composite | A tree where a node and a leaf have the same interface. | A node type with a `children` list, and one recursive function. | A sealed type or an enum with a node case and a leaf case. Rust: an `enum` with `Box` or `Vec`. |
| Decorator | Add behavior to an object or a function, and keep its interface. | A function that wraps a function. Python: a decorator. Ruby: `Module#prepend`. | A wrapper type with the same interface. Go: middleware around a handler. Kotlin: `by` delegation. |
| Facade | Callers need one simple entry point to many calls. | One module that exports the few functions that callers need. | One package, class or module with a small public API. Keep the other types private. |
| Flyweight | Many objects share most of their data, and memory is the problem. | Rare. A cache or a memoized function. | Rare. An interned value or a shared pointer (`Arc`, a pool). |
| Proxy | Control access to an object, or load it only when the code uses it. | A lazy getter. JavaScript: `Proxy` only for a library. Python: `functools.cached_property`. | Kotlin: `by lazy`. C#: `Lazy<T>`. Rust: `OnceCell`. Go, Java: a wrapper with the same interface. |

## Behavioral

| Pattern | Use when | TypeScript, JavaScript, Python, Ruby | Go, Java, Kotlin, C#, Rust |
|---|---|---|---|
| Chain of Responsibility | A request goes through a series of handlers, and each one can stop it. | The middleware list of the web framework. | The middleware or filter chain of the web framework. Go: handlers that wrap handlers. |
| Command | An action must run later, again, on a queue, or with undo. | A job function and its enqueue call. A closure for a small case. | A job type with one `run` method, or a closure. Rust: `Box<dyn FnOnce()>`. |
| Iterator | Go through a large collection one item at a time. | A generator. Ruby: an `Enumerator`. | Go: a range function or a channel. Java: `Stream`. Kotlin: `Sequence`. C#: `yield return`. Rust: `Iterator`. |
| Mediator | Many objects talk to each other, and the links become a web. | One service function or object that coordinates the others. | One coordinator type. The other types do not hold a reference to each other. |
| Memento | Save and restore the state of an object (undo). | Rare. An immutable snapshot object. | Rare. An immutable copy: a record, a data class or a `Clone`. |
| Observer | Other parts must react when a state changes. | An event emitter, a signal or the reactive values of the UI framework. | Go: channels. Kotlin: `Flow`. C#: events. Java: a listener interface. Rust: channels or callbacks. |
| State | Behavior depends on a status, and only some changes are valid. | A state machine. See `state-machines.md`. | A state machine. See `state-machines.md`. Rust, Kotlin: an enum or a sealed class for the states. |
| Strategy | The code selects one of several algorithms at run time. | Pass a function, or look it up in a map from a value to a function. | A function value, or an interface with one method. Rust: a generic with a trait bound, or a closure. |
| Template Method | Variants share the steps and change some of them. | A function that takes the changed steps as functions. A base class only when the framework needs one. | Go, Rust: a function with interface or trait parameters. Java, Kotlin, C#: an abstract class with hook methods, or the same with function parameters. |
| Visitor | Add an operation to a fixed set of node types. | A function with one branch for each node type. TypeScript: a `switch` over a union, with an exhaustive check. | Kotlin: `when` over a sealed class. Rust: `match` over an enum. C#, Java: pattern matching over a sealed type. Go: a type switch. |
