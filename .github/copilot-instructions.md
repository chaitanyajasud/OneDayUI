# Workspace Checklist

- [x] Verify `.github/copilot-instructions.md` exists.
- [x] Clarify project requirements: React and JavaScript with Vite, React Router, and Lucide.
- [x] Scaffold the project in the workspace root.
- [x] Customize the project with separate customer and admin route groups.
- [x] Install required extensions: none specified.
- [x] Compile the project with `npm run build`.
- [x] Create and run a VS Code task: not needed; `npm run dev` is the project launch command.
- [x] Launch the project for local verification.
- [x] Complete the README and workspace instructions.

# Project Notes

- Run `npm install`, then `npm run dev` to start the Vite development server.
- Storefront routes are customer-facing; `/admin/*` routes are for store administration.
- Admin route visibility in React is not security. Enforce admin roles in the ASP.NET Core API.
- Catalog and user data are sample data; replace them with API-backed data for production.
