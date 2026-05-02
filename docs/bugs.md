## Bug Tracker

| # | Bug | Status | Fix |
|---|-----|--------|-----|
| 1 | Invoices are not recorded on dashboard | Fixed | invoices.service.js `update()` now calls `invalidateFinanceCache()` |
| 2 | Mark Paid Feature not working on bills | Fixed | Added payment_mode validation before API call in bills `[id]` page |
| 3 | Delete feature on all Entities with Control to admin | Already implemented | All entity routers use `requireRole('admin')` on DELETE |
| 4 | Completed or paid invoices should also be deletable | Already implemented | No status check in `remove()` for invoices/bills |
| 5 | Tenders -> Work Orders -> Invoices & Bills for CASCADE Order | Already implemented | Cascade delete in tenders/work-orders service |
| 6 | All notes related to these entities should also be deleted with a warning | Fixed | Added notes cascade to employees/labourers/vendors service; updated frontend warnings |
| 7 | On bills, if vendor is selected from Dropdown, Vendor Name should be removed | Already implemented | Frontend: `required={!form.vendor_id}`, `readonly={!!form.vendor_id}` |
| 8 | Stock Management, Frontend does not have a way to record and add current stock | Already implemented | `/stock/new` page exists; transactions via detail page |
| 9 | Add Transaction button on stock is not working on frontend | Fixed | Added "Add Transaction" button to stock detail page header (always visible) |
| 10 | Tool Assignment History Throws Error. Assign button does not do anything | Fixed | Removed `required` attribute from entity_id input; added help text |
| 11 | Users list throw a 500 Error | Fixed | Replaced `andOnNull()` (unsupported Knex method) with `andOn(db.raw(...))` |
| 12 | Create User is not working | Fixed | Depends on fix #11 — users list endpoint now works |
| 13 | User Detail page is not working | Fixed | Depends on fix #11 — `/users/:id` endpoint works; `users/[id]` page exists |
