# Portfolio upgrade audit

Audit and phased implementation record for the existing portfolio. Its public frontend runs on Next.js App Router. The Prisma/Neon foundation is connected to a dedicated Free-plan development branch. Production remains unchanged. Phase 6.1 implements the Project Management module on development; other CMS sections and deployment remain deferred.

## Documents

1. [Existing project audit](EXISTING_PROJECT_AUDIT.md)
2. [Frontend component inventory](FRONTEND_COMPONENT_INVENTORY.md)
3. [Frontend/backend mapping](FRONTEND_BACKEND_MAPPING.md)
4. [Backend architecture proposal](BACKEND_ARCHITECTURE_PROPOSAL.md)
5. [Database design proposal](DATABASE_DESIGN_PROPOSAL.md)
6. [Free infrastructure audit](FREE_INFRASTRUCTURE_AUDIT.md)
7. [Security implementation plan](SECURITY_IMPLEMENTATION_PLAN.md)
8. [Implementation roadmap](IMPLEMENTATION_ROADMAP.md)
9. [Migration plan](MIGRATION_PLAN.md)
10. [Route and component mapping](ROUTE_COMPONENT_MAPPING.md)
11. [Dependency compatibility](DEPENDENCY_COMPATIBILITY.md)
12. [Free deployment plan](FREE_DEPLOYMENT_PLAN.md)
13. [Migration risk register](MIGRATION_RISK_REGISTER.md)
14. [Frontend migration completion](FRONTEND_MIGRATION_COMPLETION.md)
15. [Dependency security review](DEPENDENCY_SECURITY_REVIEW.md)
16. [Database implementation](DATABASE_IMPLEMENTATION.md)
17. [Prisma configuration](PRISMA_CONFIGURATION.md)
18. [Database migration guide](DATABASE_MIGRATION_GUIDE.md)
19. [Environment variables](ENVIRONMENT_VARIABLES.md)
20. [Database relationships](DATABASE_RELATIONSHIPS.md)
21. [Database provisioning report](DATABASE_PROVISIONING_REPORT.md)
22. [Development branch setup](DEVELOPMENT_BRANCH_SETUP.md)
23. [Initial migration verification](INITIAL_MIGRATION_VERIFICATION.md)
24. [Project Management module implementation](PROJECT_MODULE_IMPLEMENTATION.md)
25. [Reusable Admin UI components](ADMIN_UI_COMPONENTS.md)

The original Vite baseline remains in [existing project audit](EXISTING_PROJECT_AUDIT.md). Review the Git worktree before committing. Keep the active `.env` on development and use the ignored `.env.production.local` only when intentionally running a production-mode process.
