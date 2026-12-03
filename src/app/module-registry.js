// Module factories receive shell capabilities, never another module's repository.
export const modules = {
  books: {
    rootId: "book-module",
    home: "today",
    load: () =>
      import("../modules/book-to-action/index.js").then(
        (m) => m.createBookModule,
      ),
  },
  problems: {
    rootId: "problem-module",
    home: "home",
    load: () =>
      import("../modules/problem-finder/index.js").then(
        (m) => m.createProblemModule,
      ),
  },
};
