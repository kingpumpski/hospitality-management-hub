# Page and Route Coverage

The module registry is the source of truth for the 30 capability workspaces. The App Router catch-all page resolves each registered route through that registry, calls `notFound()` for unknown paths, and renders the matching module workspace. This avoids duplicated route definitions drifting out of sync.

The overview and workspace shell use Next.js links for navigation. Workspace dependency links are generated from the same registry. The versioned workspace metadata endpoint reads the same registry, so navigation and API metadata share one source of truth.

## Registered workspaces

- Executive command centre: `/executive`
- Property administration: `/admin/properties`
- Restaurant: `/restaurant`
- POS and orders: `/pos`
- Bar: `/bar`
- Pub: `/pub`
- Club: `/club`
- Cafeteria: `/cafeteria`
- Hotel PMS: `/hotel`
- Front desk: `/front-desk`
- Housekeeping: `/housekeeping`
- Laundry: `/laundry`
- Room service: `/room-service`
- Kitchen and production: `/kitchen`
- Inventory: `/inventory`
- Procurement: `/procurement`
- Finance: `/finance`
- Workforce: `/workforce`
- CRM and guest experience: `/crm`
- Events and catering: `/events`
- Facilities and maintenance: `/facilities`
- Food safety and compliance: `/food-safety`
- Workflow and approvals: `/workflow`
- Communications: `/communications`
- Documents: `/documents`
- Analytics and reporting: `/analytics`
- AI decision support: `/ai`
- Integrations and devices: `/integrations`
- SaaS administration: `/platform`
- Sustainability: `/sustainability`

## Missing-page policy

A route is considered present only when its registry entry resolves through the App Router. Unknown module paths return the framework's not-found response. Operational sub-pages and action screens must be added as real routes when their bounded context is implemented; do not create empty links or placeholder buttons to imply functionality.
