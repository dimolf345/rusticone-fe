# Il Rusticone - Frontend Guidelines & Agent Instructions

## 🍕 Project Overview

**Rusticone Frontend (`rusticone-fe`)** is the client web application for **"Il Rusticone"**, an artisanal pizzeria offering a dedicated buffet catering service.
The application showcases catering buffet packages, menu customization, quote/order requests, and will feature an **interactive AI chatbot** to assist customers in estimating catering needs, answering menu questions, and building customized buffet proposals.

---

## 🛠️ Technology Stack & Architecture

- **Framework**: Angular 22+ (Standalone Components, Zoneless reactivity with Signals).
- **Styling**:
  - Tailwind CSS v4 (`@tailwindcss/postcss`).
  - DaisyUI v5 (Theme configured: `caramellatte`).
  - Typography: `Playfair Display` (headings/display font) and `DM Sans` (body font).
- **State Management & Reactivity**:
  - Prefer modern Angular Signals (`signal()`, `computed()`, `effect()`, `linkedSignal()`, `resource()`).
  - Use Signal-based inputs & outputs (`input()`, `output()`, `model()`).
  - Avoid legacy RxJS constructs where native Signals suffice.
- **Control Flow**:
  - Use built-in control flow syntax (`@if`, `@for`, `@switch`, `@let`, `@defer`).
- **Forms**:
  - Reactive Forms (`FormGroup`, `FormControl`, `NonNullableFormBuilder`) or Signal-based Forms where appropriate.
- **Testing**:
  - Vitest + JSDOM (`npm test`).
- **AI / Chatbot Integration (Upcoming)**:
  - Streaming conversational UI for catering recommendations and smart buffet builder.

---

## 📐 Project Structure & Conventions

```
├── docs/                   # Architecture, service, and component documentation
├── public/                 # Static assets, images, icons, manifests
└── src/
    ├── app/
    │   ├── components/     # Reusable UI components (alerts-list, card-list-container, generic-card, main-logo, popover-menu, searchbar)
    │   ├── core/           # Core module (@core): constants, dialog, guards, interceptors, layout, mappers, mocks, models, services, utils
    │   ├── features/       # Feature-based domain routes & pages
    │   │   ├── admin/      # Admin dashboard, menu CRUD (admin-menu, add-product, edit-product, product-form), quotes (admin-quotes)
    │   │   ├── auth/       # Authentication routes & pages (login, register)
    │   │   ├── customer/   # Customer dashboard & catering area
    │   │   ├── landing/    # Public landing page & hero presentation
    │   │   └── not-found/  # 404 fallback page
    │   ├── app.config.ts   # Application providers (router with withComponentInputBinding, HttpClient + interceptors, global error listeners)
    │   ├── app.routes.ts   # Root routing definitions
    │   └── app.ts          # Root standalone component (with app.html)
    ├── environments/       # Environment configurations (@env)
    ├── styles.css          # Global styles, Tailwind v4, DaisyUI theme & custom utilities (#styles)
    ├── index.html          # HTML entrypoint
    ├── main.ts             # Application bootstrap entrypoint
    └── test-setup.ts       # Vitest & Angular TestBed setup
```

### Path Aliases

- `@core` / `@core/*` → `src/app/core` (barrel export & subpaths)
- `@env` / `@env/*` → `src/environments`
- `@mocks` / `@mocks/*` → `src/app/core/mocks` (available in `*.spec.ts` via `tsconfig.spec.json`)
- `#styles` → `./src/styles.css` (CSS `@reference "#styles";` import map in `package.json`)

---

## 🎯 Development & Agent Guidelines

### 1. Modern Angular Standards

- **Always use Standalone Components** (`standalone: true` is default in recent Angular versions; omit legacy `NgModule` unless strictly interacting with third-party legacy libraries).
- **Zoneless & Signal-first**:
  - Design components around Signals for local and shared state.
  - Utilize `ChangeDetectionStrategy.OnPush` across all components.
  - Leverage `@defer (on viewport | on interaction)` for performance and lazy-loading heavy UI elements (e.g. buffet menus, modals, chatbot widget).
- **Clean File Separation**:
  - Follow Angular style conventions: `*.component.ts` (or `*.ts` matching convention), `*.html`, and `*.css` when necessary.

### 2. UI & Design System

- **Brand Identity**: Warm, artisanal, Italian rustic yet elegant dining aesthetic.
- **DaisyUI & Tailwind**:
  - Rely on DaisyUI semantic classes (`btn`, `card`, `badge`, `modal`, `fieldset`, `label`, `input`, etc.) with the `caramellatte` theme palette.
  - Apply `--font-display` (`font-display` / Playfair Display) for titles and `--font-body` (`font-body` / DM Sans) for text.
- **Tailwind CSS & Component Styling Convention**:
  - **Do NOT write long Tailwind class chains directly in HTML templates** (unless there are only 1 or 2 classes to apply).
  - For a higher number of classes, create meaningful, semantic class names in the component's linked `*.css` file and compose them using Tailwind's `@apply` syntax.
  - In component `*.css` files, include `@reference "#styles";` at the top (mapped via `package.json` imports) so Tailwind v4 recognizes custom `@theme` tokens and utilities from `styles.css` without fragile relative paths.
- **Button Micro-Interactions & Scaling**:
  - **Always use the global `@utility btn-scale`** defined in `styles.css` for button hover and active scale animations (`hover:scale-[1.02] active:scale-[0.98]`).
  - Do NOT write ad-hoc hover/active scale utility chains. Always compose buttons using `btn-scale` in component `.css` (e.g., `@apply btn btn-primary btn-scale ...;`).
- **Mobile-First & Accessible**:
  - Ensure fully responsive layouts for mobile catering requests.
  - Adhere to WCAG accessibility guidelines (semantic HTML, proper ARIA labels, keyboard navigation).

### 3. AI Assistant Integration Guidelines (Future-proofing)

- Design modular UI components for the chat widget to easily embed or dock anywhere in the flow.
- Maintain decoupled service layers for streaming AI responses, conversation state management, and buffet tool-calling / action triggers.

### 4. Code Formatting & Style

- **Prettier**: Use Prettier for formatting (`"semi": true`, `"singleQuote": true`, `"printWidth": 100`). Always end statements with semicolons.
- **Icons**: This project uses `@ng-icons/core` to provide icons. `NgIcon` component should be used to display icons. The icons are imported from `@ng-icons/heroicons/outline` or `@ng-icons/heroicons/solid`.
- **JSDoc & Comments**: All JSDoc documentation and inline code comments must always be written in **English**.

### 5. Git & Commits

- Use Conventional Commits (`feat:`, `fix:`, `style:`, `refactor:`, `test:`, `docs:`).

### 6. Component and Services creation conventions

- For singleton services, prefer using the new `@Service()` decorator instead of the traditional `@Injectable`
- For component attributes and methods, prefer using the "#" prefix instead of the "private" access modifier

### 7. Forms & Validation

- Create forms using `FormBuilder` class, don't create directly FormGroups with syntax like form = new FormGroup({})

### 8. Types & Interfaces Naming Conventions

- All TypeScript interfaces must be prefixed with an uppercase `I` (e.g., `INavigationItem`, `IUser`, `IAlertItem`, `IErrorAction`, `IApiErrorHandler`, `ILayoutBreakpoint`).

### 9. Unit Testing Standards & Conventions

All Angular component unit tests (`*.spec.ts`) must follow this consistent structure:

- **Component & Test Variables**:
  - Always declare `component`, `fixture`, `template` (`DebugElement`), and `_componentRef` (`ComponentRef<T>`).
  - Define `const testIdPrefix = '<Component Name> - ';` at the top of the test suite (e.g., `const testIdPrefix = 'Not Found - ';`).
  - In `beforeEach`, compile components and assign:
    ```typescript
    fixture = TestBed.createComponent(MyComponent);
    component = fixture.componentInstance;
    template = fixture.debugElement;
    _componentRef = fixture.componentRef;
    fixture.detectChanges();
    ```

- **DOM Queries with `getByTestId`**:
  - Import `getByTestId` from `@core`.
  - Query DOM elements using `getByTestId(template, 'Element Name', { prefix: testIdPrefix })`.
  - Ensure HTML templates use corresponding `data-testid` attributes (e.g. `data-testid="Not Found - Card container"`).

- **Test Suite Organization & Describe Blocks**:
  - **Instantiation**: Top-level `it('should create the ... component', () => { expect(component).toBeTruthy(); });`.
  - **`describe('Layout', () => { ... })`**: Tests for UI structure, visible cards, headings, and static elements.
  - **`describe('Behavior', () => { ... })`**: Tests for user interactions, navigation/redirects, dynamic states, and service calls.
  - In the `Behavior` block, inject service doubles/mocks in a local `beforeEach` (e.g., `beforeEach(() => { authService = TestBed.inject(AuthService); });`).
