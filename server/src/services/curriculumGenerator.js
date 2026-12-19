const levels = ['Beginner', 'Intermediate', 'Advanced']
const learningStyles = ['Visual', 'Reading/Writing', 'Hands-on', 'Auditory', 'Mixed']

function unit(name, objective, exercise, subtopics, options = {}) {
  return {
    name,
    objective,
    exercise,
    subtopics,
    ...(options.beginnerOnly ? { beginnerOnly: true } : {}),
    ...(options.advancedOnly ? { advancedOnly: true } : {}),
    ...(options.weight ? { weight: options.weight } : {}),
  }
}

function module(name, topics) {
  return { name, topics }
}

const templates = [
  {
    subject: 'Python',
    aliases: ['python', 'python programming'],
    project: 'Build a command-line study planner that stores tasks and summarizes progress.',
    modules: [
      module('Python foundations', [
        unit('Syntax and the Python runtime', 'Explain how Python executes a program and write small scripts.', 'Write a script that prints a formatted weekly study plan.', ['Indentation and code blocks', 'Variables and built-in types', 'Comments and the interpreter'], { beginnerOnly: true }),
        unit('Control flow and functions', 'Use conditions, loops, and functions to organize program logic.', 'Create a menu-driven number guessing game.', ['Boolean conditions and branching', 'For and while loops', 'Parameters, return values, and scope']),
      ]),
      module('Working with data', [
        unit('Collections and comprehensions', 'Choose lists, tuples, sets, and dictionaries for common tasks.', 'Count word frequencies from a paragraph using a dictionary.', ['List and dictionary operations', 'Sets and tuple unpacking', 'Comprehensions and iteration']),
        unit('Files and exceptions', 'Read and write files while handling expected errors safely.', 'Load records from a text file and report malformed lines.', ['Paths and context managers', 'Text and JSON files', 'Exceptions and defensive input']),
      ]),
      module('Reusable Python', [
        unit('Modules and packages', 'Split code into reusable modules and use the standard library.', 'Turn the planner functions into an importable package.', ['Imports and module boundaries', 'Virtual environments and pip', 'Useful standard-library modules']),
        unit('Classes and testing', 'Model related data with classes and verify behavior with tests.', 'Add a tested Task class and persistence helpers.', ['Classes and composition', 'Dataclasses and properties', 'Unit tests and debugging']),
      ]),
    ],
  },
  {
    subject: 'C++',
    aliases: ['c++', 'cpp', 'c plus plus'],
    project: 'Build a terminal inventory manager with validated input and persistent records.',
    modules: [
      module('C++ foundations', [
        unit('Program structure and types', 'Compile a small C++ program and use its core scalar types.', 'Create a unit-conversion program with clear input and output.', ['Compilation and main()', 'Variables, types, and constants', 'Streams and formatting'], { beginnerOnly: true }),
        unit('Expressions and control flow', 'Use expressions, branches, loops, and functions to solve problems.', 'Build a menu-driven calculator with reusable operations.', ['Operators and conversions', 'Conditions and loops', 'Functions, parameters, and return values']),
      ]),
      module('Data and ownership', [
        unit('Containers and strings', 'Select standard containers and manipulate text safely.', 'Analyze a list of scores and print ranked summaries.', ['std::string and validation', 'Vectors and arrays', 'Maps, sets, and iteration']),
        unit('References and resource safety', 'Explain references, pointers, and automatic resource lifetime.', 'Refactor a record-processing function to avoid unnecessary copies.', ['References and const correctness', 'Pointers and nullptr', 'RAII and smart pointers']),
      ]),
      module('Modern C++ practice', [
        unit('Classes and interfaces', 'Design small classes with clear responsibilities and invariants.', 'Implement an inventory item and collection with tested behavior.', ['Constructors and access control', 'Composition and interfaces', 'Operator and method design']),
        unit('STL algorithms and testing', 'Combine STL algorithms with debugging and repeatable tests.', 'Add search, filtering, and tests to the inventory manager.', ['Iterators and algorithms', 'Error handling and assertions', 'Build configuration and debugging']),
      ]),
    ],
  },
  {
    subject: 'Java',
    aliases: ['java', 'java programming'],
    project: 'Build a console-based library lending application with validated records.',
    modules: [
      module('Java foundations', [
        unit('JVM, syntax, and types', 'Compile Java code and explain the role of the JVM and basic types.', 'Create a formatted console application that converts measurements.', ['JDK, JVM, and program entry point', 'Primitive and reference types', 'Variables, operators, and casting'], { beginnerOnly: true }),
        unit('Control flow and methods', 'Structure solutions using branches, loops, and methods.', 'Write a menu-driven quiz with a score summary.', ['Conditions and switch expressions', 'Loops and input validation', 'Methods, parameters, and overloading']),
      ]),
      module('Object-oriented Java', [
        unit('Classes and object design', 'Represent domain concepts with cohesive classes and encapsulation.', 'Model books and patrons with constructors and invariants.', ['Classes, objects, and constructors', 'Encapsulation and access modifiers', 'Composition and interfaces']),
        unit('Collections and generics', 'Choose Java collections and use generic types safely.', 'Index library items by identifier and search by title.', ['Lists, sets, and maps', 'Generics and type safety', 'Sorting and comparators']),
      ]),
      module('Robust applications', [
        unit('Exceptions and file I/O', 'Handle failures and persist small datasets using Java I/O.', 'Save and restore the library catalogue from a file.', ['Checked and unchecked exceptions', 'NIO paths and files', 'Validation and resource closing']),
        unit('Testing and modern Java', 'Test application behavior and use useful modern language features.', 'Add tests and a lending workflow to the library app.', ['JUnit-style test structure', 'Streams and lambdas', 'Packages, build tools, and debugging']),
      ]),
    ],
  },
  {
    subject: 'JavaScript',
    aliases: ['javascript', 'js', 'ecmascript'],
    project: 'Build an interactive task board that saves state and handles asynchronous actions.',
    modules: [
      module('JavaScript essentials', [
        unit('Values and expressions', 'Use JavaScript values, operators, and coercion deliberately.', 'Build a small browser calculator with input validation.', ['Primitive values and objects', 'Operators and equality', 'Strings, numbers, and parsing'], { beginnerOnly: true }),
        unit('Control flow and functions', 'Write reusable functions and control program flow.', 'Create a quiz with scoring and a replay option.', ['Conditions and loops', 'Function declarations and expressions', 'Parameters, returns, and scope']),
      ]),
      module('Data and the browser', [
        unit('Arrays and objects', 'Transform collections and represent records with objects.', 'Group task records by status and calculate totals.', ['Array methods and iteration', 'Object properties and destructuring', 'Map, Set, and immutable updates']),
        unit('DOM and events', 'Connect JavaScript state to accessible browser interactions.', 'Build a filterable task list with keyboard-friendly controls.', ['DOM selection and updates', 'Events and event delegation', 'Forms, validation, and accessibility']),
      ]),
      module('Asynchronous JavaScript', [
        unit('Modules and browser storage', 'Organize code into modules and persist small client-side data.', 'Split the task board and restore its state after refresh.', ['ES modules and imports', 'Local browser storage concepts', 'Error states and progressive enhancement']),
        unit('Promises and API workflows', 'Manage asynchronous work and network failures with clear states.', 'Load remote data with fetch and add retry behavior.', ['Promises and async/await', 'HTTP requests and JSON', 'Testing, debugging, and race conditions']),
      ]),
    ],
  },
  {
    subject: 'HTML/CSS',
    aliases: ['html', 'css', 'html css', 'html and css', 'html5 css3'],
    project: 'Create a responsive, accessible portfolio landing page with a reusable component style guide.',
    modules: [
      module('Semantic document structure', [
        unit('HTML document and semantics', 'Build a valid document using semantic elements for meaning.', 'Structure a student portfolio with landmarks and sections.', ['Document structure and metadata', 'Headings, landmarks, and sections', 'Links, lists, and media'], { beginnerOnly: true }),
        unit('Forms and accessibility', 'Create usable forms with labels, native validation, and accessible names.', 'Build a contact form with helpful field instructions.', ['Labels and input types', 'Native validation and error text', 'Keyboard and screen-reader basics']),
      ]),
      module('CSS foundations', [
        unit('Selectors, cascade, and box model', 'Predict how the cascade and box model affect rendered elements.', 'Style a card set with consistent spacing and typography.', ['Selectors and specificity', 'Box sizing and spacing', 'Typography, colors, and custom properties']),
        unit('Layout with Flexbox and Grid', 'Choose layout primitives for one-dimensional and two-dimensional designs.', 'Create a responsive feature grid and navigation bar.', ['Flexbox alignment and wrapping', 'Grid tracks and gaps', 'Intrinsic sizing and overflow']),
      ]),
      module('Responsive interface craft', [
        unit('Responsive design', 'Adapt content layouts to available space without device-specific assumptions.', 'Make the portfolio usable from phone to wide desktop.', ['Mobile-first media queries', 'Fluid sizing and breakpoints', 'Responsive images and content priority']),
        unit('Polish and verification', 'Use states, transitions, and browser tools to refine an interface.', 'Add focus and hover states, then inspect accessibility and layout.', ['Focus-visible and interaction states', 'Transitions and reduced motion', 'Validation with browser developer tools']),
      ]),
    ],
  },
  {
    subject: 'React',
    aliases: ['react', 'react.js', 'reactjs'],
    project: 'Build a responsive course tracker with reusable components and persistent API-backed state.',
    modules: [
      module('React mental model', [
        unit('Components and JSX', 'Compose a React screen from small, reusable components.', 'Create a course card and render a collection of courses.', ['JSX and component functions', 'Props and composition', 'Lists, keys, and conditional UI'], { beginnerOnly: true }),
        unit('State and events', 'Model interactive UI with state and event handlers.', 'Add course completion controls and a live progress summary.', ['Event handlers and controlled inputs', 'State updates and immutability', 'Lifting state to a shared owner']),
      ]),
      module('Application patterns', [
        unit('Effects and data loading', 'Synchronize with external systems and represent loading and error states.', 'Fetch course data and implement retry and empty states.', ['Effect dependencies and cleanup', 'Loading, success, and error states', 'Avoiding stale async updates']),
        unit('Forms and custom hooks', 'Validate form workflows and extract reusable stateful behavior.', 'Build a course editor and extract a reusable data hook.', ['Controlled forms and validation', 'Custom hooks and composition', 'Context for shared state']),
      ]),
      module('Production-ready React', [
        unit('Routing and application structure', 'Organize screens and navigation around clear feature boundaries.', 'Add list, detail, and settings views to the tracker.', ['Route-driven screens', 'Component and service boundaries', 'Accessible navigation and feedback']),
        unit('Testing and performance', 'Test user-visible behavior and investigate avoidable re-renders.', 'Test the course workflow and measure a list-rendering bottleneck.', ['Component behavior tests', 'Memoization trade-offs', 'Build, deployment, and error boundaries']),
      ]),
    ],
  },
  {
    subject: 'Node.js',
    aliases: ['node', 'node.js', 'nodejs'],
    project: 'Build a validated REST API for a personal reading list with automated tests.',
    modules: [
      module('Node.js foundations', [
        unit('Runtime and modules', 'Explain Node.js runtime responsibilities and organize modules.', 'Create a command-line reading list that accepts arguments.', ['Node runtime and package scripts', 'CommonJS and ES module concepts', 'Environment configuration'], { beginnerOnly: true }),
        unit('Asynchronous I/O', 'Use asynchronous APIs without blocking the event loop unnecessarily.', 'Read and summarize a set of local text files.', ['Callbacks, promises, and async/await', 'File system APIs', 'Errors and process lifecycle']),
      ]),
      module('HTTP services', [
        unit('HTTP and Express routes', 'Design resource-oriented endpoints and compose Express middleware.', 'Create list and detail routes for reading-list records.', ['HTTP methods and status codes', 'Express routers and middleware', 'JSON request and response contracts']),
        unit('Validation and persistence', 'Validate untrusted input and keep persistence logic well-bounded.', 'Add create, update, and delete with repository-level validation.', ['Request validation and error handling', 'Database model and query boundaries', 'Configuration and secrets hygiene']),
      ]),
      module('Reliable APIs', [
        unit('Authentication and authorization concepts', 'Distinguish identity, authentication, and resource authorization.', 'Add owner checks to reading-list operations.', ['Middleware and trusted identity', 'Owner-scoped resource queries', 'Abuse limits and safe errors']),
        unit('Testing and operations', 'Test API contracts and inspect service behavior during failures.', 'Add route tests and operational health reporting.', ['Unit and API tests', 'Logging and health endpoints', 'Deployment and graceful shutdown']),
      ]),
    ],
  },
  {
    subject: 'MERN Stack',
    aliases: ['mern', 'mern stack', 'mongodb express react node', 'mongodb express react node.js'],
    project: 'Build a full-stack study planner with authenticated user-owned records.',
    modules: [
      module('Web and React foundations', [
        unit('HTTP, JavaScript, and browser UI', 'Trace a browser request and build a data-driven React interface.', 'Create a study-plan screen with reusable cards and forms.', ['HTTP and JSON request lifecycle', 'React components, props, and state', 'Forms, events, and accessible UI'], { beginnerOnly: true }),
        unit('React data workflows', 'Represent asynchronous data with robust loading and error experiences.', 'Connect a list view to a mocked API and handle empty results.', ['Fetch and async/await', 'Loading, error, and empty states', 'Client-side validation and routing']),
      ]),
      module('Express and MongoDB', [
        unit('Express API design', 'Build REST endpoints with middleware, validation, and clear response contracts.', 'Implement CRUD routes for study plans.', ['Routers and middleware', 'Status codes and error handling', 'Input validation and API boundaries']),
        unit('MongoDB and Mongoose', 'Model documents and use Mongoose queries for safe CRUD operations.', 'Create user-owned study-plan documents with indexes.', ['Schema design and validation', 'Queries, indexes, and references', 'Environment configuration']),
      ]),
      module('Secure full-stack delivery', [
        unit('Authentication and ownership', 'Keep identity checks on the server and scope resources to the signed-in user.', 'Verify users cannot read or edit another learner’s plans.', ['Cookie or token authentication concepts', 'Authorization on every resource operation', 'CORS, CSRF, and secrets hygiene']),
        unit('Integration and deployment', 'Test the complete request flow and prepare a maintainable deployment.', 'Add API/client tests, environment examples, and a deployment checklist.', ['Frontend/backend integration testing', 'Build, logs, and health checks', 'Documentation and deployment workflow']),
      ]),
    ],
  },
  {
    subject: 'SQL',
    aliases: ['sql', 'structured query language'],
    project: 'Design and query a small relational database for a campus events service.',
    modules: [
      module('Relational foundations', [
        unit('Tables and relational thinking', 'Represent entities and relationships with relational tables.', 'Sketch a schema for events, venues, and attendees.', ['Rows, columns, and data types', 'Primary and foreign keys', 'Constraints and normalization intuition'], { beginnerOnly: true }),
        unit('Selecting and filtering', 'Retrieve precise result sets with projections and predicates.', 'Answer event attendance questions with filtered queries.', ['SELECT and aliases', 'WHERE, NULL, and boolean logic', 'ORDER BY and limiting results']),
      ]),
      module('Combining and summarizing data', [
        unit('Joins and relationships', 'Combine related rows while understanding join cardinality.', 'List events with venue names and attendee totals.', ['Inner and outer joins', 'Join keys and duplicate rows', 'Self-joins and relationship queries']),
        unit('Aggregation and subqueries', 'Summarize records and use subqueries for multi-step questions.', 'Find popular venues and monthly attendance patterns.', ['GROUP BY and aggregate functions', 'HAVING and grouping rules', 'Subqueries and common table expressions']),
      ]),
      module('Reliable database work', [
        unit('Writes and transactions', 'Change records safely and explain transaction guarantees.', 'Create an event registration workflow with rollback handling.', ['INSERT, UPDATE, and DELETE', 'Transactions and isolation', 'Constraints and safe write patterns']),
        unit('Indexes and schema design', 'Improve query plans and design a maintainable relational schema.', 'Add indexes for common event searches and inspect query plans.', ['Index selection and trade-offs', 'Normalization and migrations concepts', 'Query plans and testing']),
      ]),
    ],
  },
  {
    subject: 'MongoDB',
    aliases: ['mongodb', 'mongo db'],
    project: 'Build a document-backed catalog API with validated filters and pagination.',
    modules: [
      module('Document database foundations', [
        unit('Documents and collections', 'Model application data as BSON documents and explain collection boundaries.', 'Design catalog documents for books and authors.', ['BSON and JSON relationship', 'Documents, collections, and identifiers', 'Embedding versus referencing'], { beginnerOnly: true }),
        unit('CRUD and query filters', 'Create, retrieve, update, and delete documents with precise filters.', 'Implement catalog CRUD in a local practice database.', ['Insert and find operations', 'Update operators and array fields', 'Delete safety and query predicates']),
      ]),
      module('Data modeling and aggregation', [
        unit('Schema design patterns', 'Choose document shapes around access patterns and bounded growth.', 'Compare embedded reviews with referenced user activity.', ['One-to-one and one-to-many patterns', 'Bounded arrays and duplication', 'Validation and schema evolution']),
        unit('Aggregation pipelines', 'Transform and summarize data with ordered pipeline stages.', 'Report most-viewed categories and average ratings.', ['$match, $project, and $group', '$lookup and unwinding arrays', 'Pipeline order and explain output']),
      ]),
      module('Operational MongoDB', [
        unit('Indexes and performance', 'Use indexes to accelerate common query patterns and understand costs.', 'Add compound indexes and compare query plans.', ['Single and compound indexes', 'Unique and text index use cases', 'Index selectivity and write cost']),
        unit('Transactions and application integration', 'Connect MongoDB safely to an application service layer.', 'Build a Node API with validation, pagination, and failure handling.', ['Sessions and transaction boundaries', 'Connection management and configuration', 'Backups, monitoring, and access controls']),
      ]),
    ],
  },
  {
    subject: 'Data Structures and Algorithms',
    aliases: ['data structures and algorithms', 'dsa', 'algorithms', 'data structures'],
    project: 'Create a tested algorithm notebook with complexity notes and representative solutions.',
    modules: [
      module('Complexity and linear structures', [
        unit('Problem solving and complexity', 'Estimate time and space complexity and state assumptions clearly.', 'Compare two solutions to a duplicate-detection problem.', ['Input constraints and edge cases', 'Big-O time and space', 'Brute force and refinement'], { beginnerOnly: true }),
        unit('Arrays, strings, and hashing', 'Solve lookup and frequency problems with arrays and hash maps.', 'Implement frequency counting and two-sum variants.', ['Array traversal and prefix sums', 'String windows and indices', 'Hash maps, sets, and collision intuition']),
      ]),
      module('Core data structures', [
        unit('Stacks, queues, and linked lists', 'Select linear structures based on insertion and access patterns.', 'Solve balanced brackets and queue simulation tasks.', ['Stack and queue operations', 'Linked-list traversal and updates', 'Monotonic stack patterns']),
        unit('Trees and heaps', 'Traverse hierarchical data and maintain priority-based ordering.', 'Implement tree traversals and a top-k query.', ['Binary tree DFS and BFS', 'Binary search tree properties', 'Heaps and priority queues']),
      ]),
      module('Algorithms and synthesis', [
        unit('Sorting, searching, and recursion', 'Apply sorting and search strategies with clear invariants.', 'Implement binary search and compare sorting behavior.', ['Binary search boundaries', 'Sorting and stability', 'Recursion and backtracking']),
        unit('Graphs and dynamic programming', 'Recognize graph traversal and overlapping-subproblem patterns.', 'Solve a shortest-path exercise and a small knapsack variant.', ['Graph representations and BFS/DFS', 'Topological ordering and shortest paths', 'Memoization and tabulation']),
      ]),
    ],
  },
  {
    subject: 'Data Science',
    aliases: ['data science', 'data analytics'],
    project: 'Complete a reproducible exploratory analysis with a clear evidence-based report.',
    modules: [
      module('Data science workflow', [
        unit('Questions, data, and measurement', 'Translate a practical question into measurable data needs.', 'Write an analysis brief and inspect a small public dataset.', ['Question framing and assumptions', 'Rows, features, and target variables', 'Data provenance and ethics'], { beginnerOnly: true }),
        unit('Python analysis toolkit', 'Use a notebook workflow and tabular data tools to inspect a dataset.', 'Load, inspect, and summarize a CSV dataset.', ['Notebook workflow and environments', 'DataFrames and types', 'Summary statistics and visualization basics']),
      ]),
      module('Preparing and understanding data', [
        unit('Cleaning and transformation', 'Detect quality issues and apply documented transformations.', 'Handle missing values, duplicates, and inconsistent categories.', ['Missingness and duplicates', 'Type conversion and normalization', 'Reproducible transformation steps']),
        unit('Exploratory analysis', 'Use summaries and visualizations to investigate patterns responsibly.', 'Compare distributions and relationships in a selected dataset.', ['Distribution and outlier inspection', 'Group comparisons and correlation', 'Visualization choices and misleading charts']),
      ]),
      module('Communicating evidence', [
        unit('Statistical reasoning', 'Interpret uncertainty and avoid overclaiming from observational data.', 'Write a short analysis of a sample or group comparison.', ['Sampling and variability', 'Confidence and significance concepts', 'Bias, confounding, and limitations']),
        unit('Reproducible project delivery', 'Present methods, findings, and caveats in a reproducible workflow.', 'Publish a notebook and concise visual report for the project.', ['Notebook cleanup and reproducibility', 'Narrative and chart annotation', 'Review, ethics, and next-step questions']),
      ]),
    ],
  },
  {
    subject: 'Machine Learning',
    aliases: ['machine learning', 'ml'],
    project: 'Build and evaluate a documented prediction workflow on a small, well-understood dataset.',
    modules: [
      module('Machine learning foundations', [
        unit('Problem framing and data splits', 'Map a prediction question to inputs, target, and evaluation risks.', 'Define a baseline and leakage-safe split for a dataset.', ['Supervised and unsupervised tasks', 'Features, labels, and baselines', 'Train, validation, and test splits'], { beginnerOnly: true }),
        unit('Data preparation and evaluation', 'Build a preprocessing workflow and select suitable evaluation metrics.', 'Compare a baseline using metrics suited to its class balance.', ['Missing values and encoding', 'Scaling and data pipelines', 'Confusion matrix and metric trade-offs']),
      ]),
      module('Core learning methods', [
        unit('Regression and regularization', 'Fit regression models and reason about generalization and regularization.', 'Compare linear and regularized models on a numeric target.', ['Linear regression assumptions', 'Loss functions and coefficients', 'Overfitting and regularization']),
        unit('Classification and trees', 'Train classification and tree models and interpret their decision behavior.', 'Compare a logistic model with a decision tree.', ['Logistic classification', 'Decision trees and ensembles', 'Thresholds and class imbalance']),
      ]),
      module('Model improvement and delivery', [
        unit('Validation and feature work', 'Use cross-validation and careful feature engineering without leakage.', 'Tune a small model with a reproducible validation strategy.', ['Cross-validation and search', 'Feature engineering and selection', 'Error analysis and calibration']),
        unit('Responsible model delivery', 'Document model limitations and build a reproducible end-to-end experiment.', 'Deliver the project with a model card and reproducible evaluation.', ['Pipelines and experiment tracking', 'Fairness, privacy, and robustness', 'Reproducibility and deployment boundaries']),
      ]),
    ],
  },
  {
    subject: 'Flask',
    aliases: ['flask', 'flask python'],
    project: 'Build a small Flask JSON API with validated routes and a server-rendered page.',
    modules: [
      module('Flask application basics', [
        unit('Application setup and routes', 'Create a Flask application and map routes to clear responses.', 'Build a small multi-page reading list application.', ['Python environment and Flask setup', 'Application factory basics', 'Routes, methods, and responses'], { beginnerOnly: true }),
        unit('Templates and request data', 'Render templates and validate form and query input.', 'Add a form that creates a reading-list entry.', ['Jinja templates and inheritance', 'Request data and validation', 'Static assets and URL building']),
      ]),
      module('Application structure', [
        unit('Blueprints and configuration', 'Organize features into blueprints and separate configuration safely.', 'Split the application into catalog and account blueprints.', ['Blueprint registration', 'Environment-based settings', 'Error handlers and logging']),
        unit('Persistence and validation', 'Connect a data layer and validate requests before persistence.', 'Persist list items and add update and delete workflows.', ['Database integration patterns', 'Schema and form validation', 'Transactions and migration concepts']),
      ]),
      module('Reliable Flask delivery', [
        unit('Authentication and API boundaries', 'Protect routes and keep authorization checks near resource access.', 'Add owner-scoped access to private reading-list entries.', ['Session and authentication concepts', 'Authorization and CSRF protection', 'JSON errors and API contracts']),
        unit('Testing and deployment', 'Test application behavior and prepare a production-aware configuration.', 'Add route tests and a deployment checklist.', ['Flask test client and fixtures', 'Production server and secrets', 'Monitoring and maintenance']),
      ]),
    ],
  },
  {
    subject: 'Git and GitHub',
    aliases: ['git', 'github', 'git and github', 'git & github', 'version control'],
    project: 'Deliver a small feature through a reviewed GitHub pull request with a clean history.',
    modules: [
      module('Version control essentials', [
        unit('Repository and snapshots', 'Explain working tree, staging area, commits, and repository history.', 'Initialize a practice repository and create descriptive commits.', ['Repository and working tree states', 'Staging and inspecting diffs', 'Commit messages and history'], { beginnerOnly: true }),
        unit('Branches and collaboration', 'Use branches to isolate work and integrate changes safely.', 'Create a feature branch and merge it into a local main branch.', ['Branch creation and switching', 'Merge commits and conflict basics', 'Remote tracking and push/pull']),
      ]),
      module('Working with GitHub', [
        unit('Pull requests and review', 'Use pull requests to explain changes and respond to review feedback.', 'Open a practice pull request with context and a test plan.', ['Forks and repository permissions', 'Pull request descriptions and review', 'Issues, labels, and project context']),
        unit('Conflicts and recovery', 'Resolve common conflicts and recover from safe-to-rewrite mistakes.', 'Resolve a deliberate conflict and inspect reflog history.', ['Conflict markers and merge tools', 'Revert versus reset concepts', 'Reflog and recovery boundaries']),
      ]),
      module('Team-quality workflows', [
        unit('History and release hygiene', 'Maintain understandable history and coordinate tagged releases.', 'Prepare a reviewed release with notes and a version tag.', ['Interactive rebase concepts', 'Tags and release notes', 'Protected branches and review rules']),
        unit('Automation and security', 'Use repository automation and protect sensitive content.', 'Add a basic CI workflow and inspect secret-handling rules.', ['GitHub Actions workflow concepts', 'Ignore rules and secret prevention', 'Checks, status, and collaboration etiquette']),
      ]),
    ],
  },
]

function normalizeSubject(value) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[+#]/g, (character) => (character === '+' ? ' plus ' : ' sharp '))
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

function getTemplate(subject) {
  const normalized = normalizeSubject(subject)
  return templates.find((entry) =>
    [entry.subject, ...entry.aliases].some(
      (alias) => normalizeSubject(alias) === normalized,
    ),
  )
}

function formatDate(date) {
  return date.toISOString().slice(0, 10)
}

function getStyleExercise(exercise, style) {
  if (style === 'Visual') return `${exercise} Include a labeled diagram or visual summary.`
  if (style === 'Reading/Writing') return `${exercise} Finish with a short written explanation in your own words.`
  if (style === 'Auditory') return `${exercise} Explain your solution aloud and record the key takeaways.`
  if (style === 'Hands-on') return `${exercise} Make the result runnable or directly testable.`
  return exercise
}

function getLevelTopics(templateModule, level) {
  const selected = templateModule.topics.filter((entry) => {
    if (level !== 'Beginner' && entry.beginnerOnly) return false
    if (level !== 'Advanced' && entry.advancedOnly) return false
    return true
  })

  if (level === 'Advanced') {
    selected.push(
      unit(
        `Advanced practice: ${templateModule.name}`,
        `Apply the ${templateModule.name.toLowerCase()} ideas to a less constrained problem and justify the design.`,
        `Solve a challenge that combines multiple ${templateModule.name.toLowerCase()} concepts and document trade-offs.`,
        ['Compare at least two viable approaches', 'Analyze edge cases and complexity', 'Write a short design rationale'],
        { weight: 2 },
      ),
    )
  }
  return selected
}

function allocateMinutes(entries, totalMinutes) {
  const weights = entries.map((entry) => entry.weight || 1)
  const weightTotal = weights.reduce((sum, weight) => sum + weight, 0)
  const exact = weights.map((weight) => (weight / weightTotal) * totalMinutes)
  const allocations = exact.map((value) => Math.floor(value))
  let remainder = totalMinutes - allocations.reduce((sum, value) => sum + value, 0)
  const order = exact
    .map((value, index) => ({ index, fraction: value - allocations[index] }))
    .sort((first, second) => second.fraction - first.fraction)
  for (let index = 0; index < remainder; index += 1) {
    allocations[order[index % order.length].index] += 1
  }
  return allocations
}

function scheduleEntries(entries, startDate, durationDays, dailyHours) {
  const totalMinutes = Math.max(1, Math.round(durationDays * dailyHours * 60))
  const allocations = allocateMinutes(entries, totalMinutes)
  const dailyMinutes = dailyHours * 60
  let elapsedMinutes = 0

  return entries.map((entry, index) => {
    const suggestedDurationMinutes = allocations[index]
    elapsedMinutes += suggestedDurationMinutes
    const dayOffset = Math.min(
      durationDays - 1,
      Math.max(0, Math.ceil(elapsedMinutes / dailyMinutes) - 1),
    )
    const targetDate = new Date(startDate)
    targetDate.setUTCDate(targetDate.getUTCDate() + dayOffset)
    return {
      ...entry,
      suggestedDurationMinutes,
      targetDate: formatDate(targetDate),
    }
  })
}

function generateCurriculum(input, now = new Date()) {
  const template = getTemplate(input.subject)
  if (!template) {
    return {
      supported: false,
      message: 'We do not have a curated template for this subject yet. Use the manual roadmap builder to create a learning path.',
      subject: input.subject.trim(),
    }
  }

  const level = input.skillLevel || 'Beginner'
  const durationDays = input.durationDays
  const dailyStudyHours = input.dailyStudyHours
  const startDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
  const allTopics = []

  for (const templateModule of template.modules) {
    for (const entry of getLevelTopics(templateModule, level)) {
      allTopics.push({
        ...entry,
        moduleName: templateModule.name,
        kind: 'learning',
      })
    }
    allTopics.push({
      name: `Revision session: ${templateModule.name}`,
      objective: `Retrieve and connect the key ideas from ${templateModule.name}.`,
      exercise: `Complete a short closed-book review, revisit one difficult concept, and correct your notes.`,
      subtopics: ['Recall the main concepts', 'Review errors and misconceptions', 'Record questions for the next module'],
      moduleName: templateModule.name,
      kind: 'revision',
      weight: 1,
    })
  }

  let projectTopicIndex = -1
  if (input.includeProject) {
    projectTopicIndex = allTopics.length
    allTopics.push({
      name: 'Final practical project',
      objective: `Demonstrate the selected skills by completing this project: ${template.project}`,
      exercise: template.project,
      subtopics: ['Plan the project and define success criteria', 'Build an initial working version', 'Test, refine, and present the result'],
      moduleName: 'Capstone project',
      kind: 'project',
      weight: 3,
    })
  }

  const scheduled = scheduleEntries(allTopics, startDate, durationDays, dailyStudyHours)
  const modules = template.modules.map((templateModule, moduleIndex) => {
    const moduleTopics = scheduled
      .filter((entry) => entry.moduleName === templateModule.name)
      .map((entry, index) => ({
        name: entry.name,
        description: entry.objective,
        learningObjectives: [entry.objective],
        practicalExercises: [getStyleExercise(entry.exercise, input.learningStyle)],
        kind: entry.kind,
        status: 'Not Started',
        priority: 'Medium',
        order: index,
        suggestedDurationMinutes: entry.suggestedDurationMinutes,
        targetDate: entry.targetDate,
        subtopics: entry.subtopics.map((name, subtopicIndex) => ({
          name,
          description: '',
          status: 'Not Started',
          priority: 'Medium',
          order: subtopicIndex,
        })),
      }))
    const moduleMinutes = moduleTopics.reduce(
      (sum, topic) => sum + topic.suggestedDurationMinutes,
      0,
    )

    return {
      title: templateModule.name,
      description: `A curated ${level.toLowerCase()}-level sequence for ${templateModule.name.toLowerCase()}.`,
      order: moduleIndex,
      suggestedDurationMinutes: moduleMinutes,
      targetDate: moduleTopics[moduleTopics.length - 1]?.targetDate || formatDate(startDate),
      topics: moduleTopics,
      milestones: [
        {
          title: `Complete ${templateModule.name}`,
          description: `Finish the learning and revision sessions in ${templateModule.name}.`,
          targetDate: moduleTopics[moduleTopics.length - 1]?.targetDate || formatDate(startDate),
          status: 'Not Started',
          order: moduleIndex,
        },
      ],
    }
  })

  let finalProject = null
  if (input.includeProject) {
    const projectEntry = scheduled[projectTopicIndex]
    const projectModule = modules[modules.length - 1]
    const projectTopic = {
      name: projectEntry.name,
      description: projectEntry.objective,
      learningObjectives: [projectEntry.objective],
      practicalExercises: [getStyleExercise(projectEntry.exercise, input.learningStyle)],
      kind: 'project',
      status: 'Not Started',
      priority: 'High',
      order: projectModule.topics.length,
      suggestedDurationMinutes: projectEntry.suggestedDurationMinutes,
      targetDate: projectEntry.targetDate,
      subtopics: projectEntry.subtopics.map((name, order) => ({
        name,
        description: '',
        status: 'Not Started',
        priority: 'Medium',
        order,
      })),
    }
    projectModule.topics.push(projectTopic)
    projectModule.suggestedDurationMinutes += projectTopic.suggestedDurationMinutes
    projectModule.targetDate = projectTopic.targetDate
    projectModule.milestones.push({
      title: 'Present the final project',
      description: 'Test, refine, and present the completed practical project.',
      targetDate: projectTopic.targetDate,
      status: 'Not Started',
      order: projectModule.milestones.length,
    })
    finalProject = {
      title: template.project.split('.')[0],
      description: template.project,
      suggestedDurationMinutes: projectEntry.suggestedDurationMinutes,
      targetDate: projectEntry.targetDate,
      resources: [],
      notes: '',
    }
  }

  const milestones = modules.flatMap((entry) => entry.milestones)
  const targetDate = new Date(startDate)
  targetDate.setUTCDate(targetDate.getUTCDate() + durationDays - 1)
  const goal = input.goal.trim()

  return {
    supported: true,
    roadmap: {
      title: `${template.subject}: ${goal}`.slice(0, 100),
      subject: template.subject,
      description: `Curated rule-based ${level.toLowerCase()} curriculum to help you ${goal}. Generated from the built-in ${template.subject} template; no external AI or API is used.`,
      goal,
      skillLevel: level,
      durationDays,
      dailyStudyHours,
      learningStyle: input.learningStyle || '',
      includeProject: Boolean(input.includeProject),
      startDate: formatDate(startDate),
      targetDate: formatDate(targetDate),
      topics: [],
      modules,
      milestones,
      finalProject,
      generation: {
        engine: 'curated-rule-based',
        template: template.subject,
        skillLevel: level,
        generatedAt: now.toISOString(),
      },
    },
  }
}

exports.generateCurriculum = generateCurriculum
exports.getSupportedSubjects = () => templates.map((template) => template.subject)
exports.learningStyles = learningStyles
exports.levels = levels
exports.normalizeSubject = normalizeSubject
