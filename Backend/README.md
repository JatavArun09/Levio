# Levio backend

Levio runs as one ASP.NET Core (.NET 10) application. Business code is organized
into independent module projects; all modules currently use one SQL Server
database through a shared EF Core context.

## Module ownership

| Project | Owns |
| --- | --- |
| `Modules/Levio.Modules.Identity` | Users, departments, roles, authentication endpoints, password hashing and JWT services |
| `Modules/Levio.Modules.LeaveManagement` | Leave types, calendar rules, requests, balances, validators, CQRS handlers and leave API endpoints |
| `Modules/Levio.Modules.Identity.Contracts` | Employee directory DTO and interface used across module boundaries |
| `Modules/Levio.Modules.Auditing` | Audit record domain model |
| `Levio.SharedKernel` | Base entity, base domain exception, generic repository and unit-of-work abstractions |
| `Levio.Infrastructure` | Shared SQL Server context, module-grouped EF mappings, seeds, repository adapters, audit change interceptor and migrations |
| `Levio.WebApi` | Composition root, middleware, Swagger, hosting and diagnostic endpoints |

Identity has working authentication services and controllers. Leave Management
implements the employee self-service milestone from roadmap phase 8, the
approval/rejection workflow from phase 9, HR balance allocation, and the holiday
calendar. Auditing's `AuditLog` table is written by the Infrastructure audit
change interceptor (phase 10); the Auditing module itself still only owns the
domain model.

## Dependency rules

```mermaid
flowchart TD
    Host[WebApi] --> Identity
    Host --> Leave[Leave Management]
    Host --> Audit[Auditing]
    Host --> Infra[Infrastructure]
    Infra --> Identity
    Infra --> Leave
    Infra --> Audit
    Identity --> Shared[SharedKernel]
    Leave --> Shared
    Identity --> Contracts[Identity Contracts]
    Leave --> Contracts
    Audit --> Shared
    Infra --> Shared
```

- Modules reference SharedKernel and explicitly permitted contract assemblies;
  they do not reference another module's implementation, Infrastructure, or EF
  Core. Domain and application folders live inside their owning module.
- Infrastructure implements repository ports declared by the owning module and
  registers persistence only. Each module registers its own application services.
- Cross-module relationships use scalar IDs. Infrastructure configures the
  existing foreign keys without entity navigation properties across modules.
- Entities and repository ports remain public for persistence adapters.
  Authentication service implementations are internal; the host uses module
  registration methods. Do not use public entity types as a shortcut for
  cross-module business calls.
- Leave Management uses `IEmployeeDirectory` from Identity.Contracts to check
  active employee status and the department's designated manager. Identity
  implements that interface. The contract project has no entity, repository,
  framework, or EF dependencies; architecture checks explicitly allow only these
  contract references.
- Shared persistence is an intentional compromise. There is one DbContext,
  transaction boundary, and migration history, so database changes remain
  coordinated. Module-specific contexts and independently deployed services are
  outside this conversion.

## Run locally

From the repository root:

```powershell
dotnet build Backend/Levio.slnx --configuration Release
dotnet test Backend/Levio.Tests --configuration Release --no-build
dotnet run --project Backend/Levio.WebApi --launch-profile https
```

Install the .NET 10 SDK and configure `ConnectionStrings:DefaultConnection` for
SQL Server using the normal ASP.NET Core configuration providers. Configure
`JwtSettings:Issuer`, `Audience`, `AccessTokenMinutes`, and `RefreshTokenDays`;
provide `JwtSettings__SecretKey` only through a secret manager or environment
variable. Startup rejects missing issuer/audience, signing keys shorter than 32
UTF-8 bytes, and nonpositive token lifetimes. For a local PowerShell session:

```powershell
$env:JwtSettings__SecretKey = '<a unique secret of at least 32 UTF-8 bytes>'
```

The HTTPS launch profile listens on `https://localhost:7017`; Swagger is
available at `/swagger` in Development. HTTP is redirected to HTTPS and HSTS is
enabled outside Development.
Use Release configuration if an existing Debug API process locks its output files.

## Authentication and user flow

The login, refresh, and logout routes are anonymous; the current-user route
requires a bearer token:

- `POST /api/Auth/login`
- `POST /api/Auth/refresh-token`
- `POST /api/Auth/logout`
- `GET /api/Auth/me` returns contact and employment details.
- `PUT /api/Auth/me` updates first and last name, work email, preferred name, work phone and work location. Changing email changes the next sign-in.

All other endpoints require a valid bearer token by default. The former test and
diagnostic routes have been removed. Controller discovery explicitly includes
Identity.

Access tokens expire after 15 minutes by default. Refresh tokens are generated
cryptographically, stored only as SHA-256 hashes, rotated on use, and placed in a
`Secure`, `HttpOnly`, `SameSite=Strict` `__Host-levio-refresh` cookie. They are
never returned in JSON. Login and refresh are rate limited to five requests per
minute for each client IP. Token validation checks that the user is still active,
so disabling or deleting a user invalidates their authenticated requests.

There is no public registration route. Review the active sample accounts created
by the seed migrations before enabling real users. Disable or replace sample
credentials in any shared environment. On installations without an active HR
administrator, configure the one-time bootstrap with a valid department.

```powershell
$env:InitialAdministrator__Email = 'hr.admin@example.com'
$env:InitialAdministrator__EmployeeCode = 'HR001'
$env:InitialAdministrator__Password = '<14+ character unique password with upper, lower, digit and symbol>'
```

The bootstrap only creates an account when no active HR administrator exists; it
never resets or reactivates an existing account. Store the password outside source
control and remove the bootstrap variables after the account has been created.

## Database and migrations

Apply migrations explicitly before deploying this version. Back up the target
database and review the SQL first. The ConfigurableLeavePolicies migration
converts the four numeric leave codes to text for every organization and adds
policy columns and indexes. Custom codes cannot be converted back to the old
enum. EmployeeProfileFields adds three optional columns to Users.

Run these commands from the repository root against the intended environment.

```powershell
dotnet ef migrations list --project Backend/Levio.Infrastructure --startup-project Backend/Levio.WebApi --configuration Release
dotnet ef migrations script --idempotent --project Backend/Levio.Infrastructure --startup-project Backend/Levio.WebApi --configuration Release
dotnet ef database update --project Backend/Levio.Infrastructure --startup-project Backend/Levio.WebApi --configuration Release
```

New mappings and seeds go in the owning module's Infrastructure subfolder and
are discovered by `ApplicationDbContext`. Do not reset migration history or
create a replacement initial migration for existing databases.

## Leave self-service APIs

Leave endpoints require a bearer token. The calendar returns a plain object. Most other routes return the
`success`, `message`, `data`, `errors` envelope. History includes pagination in
`meta`; successful cancellation returns HTTP 204. Profile responses include the additional
contact and employment fields described above.

| Method and route | Behavior |
| --- | --- |
| `GET /api/v1/leave-calendar` | Organization date, leave year start month and configured holidays |
| `POST /api/v1/leave-types`, `PUT /api/v1/leave-types/{id}` | HR creates or updates a policy |
| `GET /api/v1/leave-types` | List active types |
| `GET /api/v1/leave-types/{id}` | View active type details |
| `GET /api/v1/leave-balances?year=2026` | Own allocations, used, pending and available days |
| `GET /api/v1/leave-balances/{userId}?year=2026` | Designated department manager or HRAdmin access |
| `GET /api/v1/leave-requests?pageNumber=1&pageSize=10&status=Pending` | Own history, newest first; page size 1–100 |
| `GET /api/v1/leave-requests/{id}` | Owner, designated department manager, or HRAdmin |
| `POST /api/v1/leave-requests` | Submit Pending request, or save Draft |
| `PUT /api/v1/leave-requests/{id}` | Owner updates a Draft or submits it |
| `DELETE /api/v1/leave-requests/{id}` | Owner cancels Pending/Draft; restores a Pending reservation |
| `GET /api/v1/leave-requests/pending?pageNumber=1&pageSize=10&userId=` | Paged approval queue with optional `search`, excludes self |
| `POST /api/v1/leave-requests/{id}/approve` | Manager/HRAdmin approves a Pending request |
| `POST /api/v1/leave-requests/{id}/reject` | Manager/HRAdmin rejects a Pending request; body `{ "comment": "10-500 chars" }` |
| `PUT /api/v1/leave-balances` | HRAdmin upserts an allocation: `{ "userId", "leaveTypeId", "year", "allocatedDays" }` |
| `GET /api/v1/holidays?year=2026` | Holidays in the leave year |
| `POST /api/v1/holidays` | HRAdmin adds `{ "date": "YYYY-MM-DD", "name": "2-100 chars" }`; duplicate dates return 409 |
| `DELETE /api/v1/holidays/{id}` | HRAdmin removes a holiday |

Employee, Manager and HRAdmin roles can use self-service. `RequireAuthenticated`,
`RequireEmployee`, `RequireManager` and `RequireHRAdmin` policies are registered.
The service independently checks active employee status and resource access
through the Identity contract. Request ownership always comes from the JWT,
never from a submitted employee ID.

### Approval workflow

Only Pending requests can be approved or rejected, and the decision runs inside
the same per-employee application lock as submission and cancellation, so it
serializes against the requester's own writes. Approval increments `UsedDays`
(the `RemainingDays` reservation made at submission stays consumed); rejection
and cancellation restore `RemainingDays`. Approval stores `ApprovedAt` and
`ApprovedByUserId`; rejection stores a required plain-text comment.

For manager routing, the department manager or an active delegate can decide
during the assigned dates. HR administrators can also decide within their own
organization. An HR rule takes priority over manager routing for matching
durations. Each request needs a single decision. There is no timed escalation.
Self-approval is always rejected with
HTTP 403, including for HRAdmin. Deciding a non-Pending request returns 409. If
HR reduced the allocation below the reserved days after submission, approval
returns 422 instead of over-consuming the balance.

### Holidays

Holiday dates live in the `Holidays` table (unique per organization and date) and are managed
through the holiday endpoints above. The `LeaveCalendar:Holidays` configuration
array is still honored and is merged with database holidays for day counting;
the API lists only database rows. Holiday changes affect new requests only —
stored request durations are never recalculated.

### HR balance allocation

`PUT /api/v1/leave-balances` creates or updates the row for
user/type/year and recomputes `RemainingDays = AllocatedDays − UsedDays −
PendingDays`. Allocations below already used or reserved days return 422. The
target must be an active employee and the leave type active. Submission still
requires an existing allocation row; missing rows return HTTP 422.

Submit a request, choosing future/current dates:

```json
{
  "leaveTypeId": 1,
  "startDate": "2026-11-02",
  "endDate": "2026-11-03",
  "isHalfDay": false,
  "halfDayType": null,
  "reason": "Family function and travel arrangements.",
  "saveAsDraft": false
}
```

Set `saveAsDraft` to `true` to save without reserving balance. A PUT with
`saveAsDraft=false` submits an existing Draft and performs submission checks.
For a type that allows half days, set the same start/end date, `isHalfDay=true`, and
`halfDayType="AM"` or `"PM"`. Corrected half-day and user-role enum names match
the specification; no database column or seeded value changes are required.

Validation rejects past dates, invalid/inactive leave types, reason text outside
10–500 characters or containing markup delimiters, invalid half-day combinations,
overlaps with Pending/Approved requests, insufficient balance and excessive
duration. Opposite AM/PM slots on the same working day may coexist. The default
limits are 30 eligible days per request, 5 eligible CL days and 7 calendar
days' advance notice for EL. Defaults can be configured before deployment:

```json
{
  "LeaveCalendar": {
    "YearStartMonth": 4,
    "TimeZoneId": "Asia/Kolkata",
    "Holidays": [],
    "MaxRequestDays": 30,
    "MaxCasualLeaveDays": 5,
    "EarnedLeaveNoticeDays": 7
  }
}
```

The configured time zone defines today. By default, CL/SL/EL exclude Saturdays, Sundays,
and holiday dates (`YYYY-MM-DD`) from the `Holidays` table plus the configured
`LeaveCalendar:Holidays` array. WFH includes calendar days and uses
its own allocation, without spending CL/SL/EL. The leave year is identified by
its starting year: `2026` means April 1, 2026 through March 31, 2027 by default.
The holiday list starts empty; HR adds dates through `POST /api/v1/holidays`.
Keep the year-start setting stable once balances and requests exist.

Pending submission reduces `RemainingDays`; approval moves the days into
`UsedDays`, rejection and cancellation restore the reservation. Drafts reserve
nothing. Cancellation restores the stored request duration exactly once. A
database transaction and a transaction-owned, per-employee SQL Server
application lock serialize submission, cancellation and approval decisions across
API instances. Balance/request changes roll back together.

HR manages policy settings in Leave Types. Codes are permanent, uppercase and
unique within the organization. The first character must be a letter. Up to
15 further letters, digits, hyphens or underscores are allowed. Each policy can
specify half days, working or calendar days, a maximum of 1–366 days per
request and 0–365 calendar days of notice. Existing types fall back to the
server settings until overridden.

HR uses Balances to assign an allocation for each employee, leave type and
year. The annual default is a suggestion. Saving a policy leaves existing
allocations intact. Missing allocations appear as zero and submission returns
HTTP 422.

Malformed input returns 400, permission failures 401/403, missing records 404,
overlap/state/lock conflicts 409, and business rule/balance failures 422. New API
errors use the versioned envelope without exposing internal exception details.

### Audit logging (phase 10)

`AuditChangeInterceptor` (an EF Core `SaveChangesInterceptor` in Infrastructure)
records every `Create`, `Update`, and `Delete` of `LeaveRequest`, `LeaveBalance`
and `Holiday` entities into the existing `AuditLogs` table: acting user and IP
from the HTTP context, correlation ID from the request trace, and JSON old/new
values for the properties that actually changed (soft deletes are reported as
`Delete`). Audit rows are written by a guarded follow-up save after the business
commit, with generated keys filled in, so an audit failure is logged and never
fails the business write. Auth login/logout events are not yet audited.

### Workflow limits and verification

Requests must start today or later and stay within one leave year. Split a
cross-year absence into separate requests. Employees can cancel drafts and
pending requests. Approved leave has no self-service cancellation.

The test project runs isolated SQLite fixtures against the EF mappings and
handlers. Validate generated migrations, filtered indexes and transaction
locking separately on a SQL Server staging database before rollout.
