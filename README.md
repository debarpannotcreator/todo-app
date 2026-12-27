# alldone — a simple to-do list

alldone is a clean, local-first to-do list app built with plain HTML, CSS, and JavaScript. It uses the Roboto typeface, a simple blue-and-white interface, and a straightforward layout. No frameworks, no build step, no account required. Everything you add stays in your browser's `localStorage`.

## Technologies Used

plain HTML, CSS, and JavaScript.

## Run it

From the `todo-app` folder:

```powershell
py -m http.server 4173 --bind 127.0.0.1
```

Then open <http://127.0.0.1:4173/>.

You can also open `index.html` directly in a modern browser. Serving it locally is recommended so fonts and browser storage behave consistently.

## What it does

- **Add tasks fast** with the quick-add bar. Optionally set a due date, list, and priority before pressing Enter.
- **Edit any task** by clicking its title or edit icon: change the title, notes, due date, list, or priority.
- **Delete tasks** from the card or the edit dialog. A short **Undo** toast protects accidental deletes.
- **Complete tasks** with the round checkbox. Completed tasks move into their own section and can be marked active again.
- **Smart views** in the sidebar:
  - **All tasks** — everything, with overall progress.
  - **Today** — overdue and due-today tasks, plus what you finished today.
  - **Upcoming** — open tasks scheduled after today.
  - **Completed** — everything you've finished, including a "Clear all completed" action with undo.
- **Custom lists** with a name and colour. Create, rename, recolour, and delete lists; deleting a list moves its tasks to your first list instead of deleting them.
- **Search** across titles and notes, with an empty state that explains what happened.
- **Sorting**: Smart, Due date, Priority, Newest first, or A–Z.
- **Light and dark themes**, following the system preference on first visit.
- **Responsive layout**: a two-column desktop workspace and a mobile layout with an off-canvas drawer and bottom-sheet dialogs.
- **Starter content**: three lists (Personal, Work, Errands) and seven sample tasks so the app doesn't open empty. Delete or edit them freely.

## Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| `N` | Focus the quick-add field |
| `/` or `Ctrl+K` / `Cmd+K` | Focus search |
| `Esc` | Close a dialog or the mobile drawer; in search, clear the query, then blur the field |
| `Ctrl+Enter` / `Cmd+Enter` in the task dialog | Save changes |
| `Enter` in the quick-add field | Add the task |

## Data and persistence

- All tasks, lists, view, sort order, and theme are saved to `localStorage` under the key `tempo.state.v1` (the key is kept so existing saved data carries over).
- Data stays on this device and in this browser. There is no backend, account system, or cloud sync.
- Clearing site data/browser storage resets the app to the starter content.
- If storage is blocked or full, alldone keeps working for the current session and shows a one-time warning toast.

## Project structure

```
todo-app/
├── index.html          # Markup, inline SVG icon sprite, dialogs, toast
├── styles.css          # Design tokens, themes, layout, components, responsive rules
├── app.js              # State, localStorage, rendering, and all interactions
├── assets/alldone-mark.svg  # Logo mark and browser favicon
├── assets/fonts/       # Bundled Roboto variable webfont (400–700)
└── README.md
```

## GitHub Repository Link
<https://github.com/debarpannotcreator/todo-app>



No dependencies, package manager, or bundler are needed.
