import { readMatchingOptions, type MatchingItem } from './matchingItems.ts'
import { readShopifyFields, type ShopifyFields } from './shopifyFields.ts'
import { schemaDetail } from '../errorDetail.ts'
import { z } from 'zod'
import { authUserSchema, featureAccessSchema, switchedBySchema } from './authSchemas.ts'
import { ApiError } from './ApiError.ts'
import {
  readAreaAccess,
  readRoleFeatures,
  readRoleSave,
  type AreaAccess,
  type RoleCreateBody,
  type RoleFeature,
} from './rolePermissions.ts'
import { apiClient, refreshCsrfSession } from './client.ts'
import { CSRF_PATH, setCsrfToken } from './csrf.ts'
import {
  readEmailPreview,
  readEmailTemplate,
  readEmailTemplateList,
  readEmailWrite,
  type EmailPreview,
  type EmailTemplate,
  type EmailTemplateBody,
  type EmailTemplateList,
} from './emailTemplates.ts'
import {
  cronJobDetailSchema,
  cronJobListSchema,
  type CronJobDetail,
  type CronJobDetailParams,
  type CronJobList,
} from './cronJobs.ts'
import {
  emailLogDetailSchema,
  emailLogListSchema,
  emailLogTypesSchema,
  type EmailLogDetail,
  type EmailLogList,
  type EmailLogParams,
  type EmailLogType,
} from './emailLog.ts'
import { readInvoiceDetail, type InvoiceDetail } from './invoiceDetail.ts'
import {
  readCreatedDefinition,
  readMetafieldDefinitions,
  readMetaobjects,
  type MetafieldDefinition,
  type MetaobjectPage,
} from './collectionMetafields.ts'
import { readOrderSummary, type OrderSummary } from './orderSummary.ts'
import {
  readLeaveList,
  readLeaveTypeWrite,
  readLeaveDetail,
  readLeavePreview,
  readLeaveWrite,
  readMyLeave,
  type LeaveApplyBody,
  type LeaveDetail,
  type LeaveItem,
  type LeaveList,
  type LeaveListParams,
  type LeavePreview,
  type LeaveUpdateBody,
  type LeaveTypeBody,
  type LeaveTypeUpdateBody,
  type LeaveTypeSetting,
  type MyLeave,
} from './leave.ts'
import {
  employeePayrollResponseSchema,
  payrollResponseSchema,
  payrollSettingsResponseSchema,
  type EmployeePayroll,
  type EmployeePayrollParams,
  type Payroll,
  type PayrollParams,
  type PayrollSettingsAnswer,
  readPayrollConfirm,
  type PayrollConfirmAnswer,
  type PayrollConfirmBody,
  type PayrollSettingsBody,
} from './payroll.ts'
import {
  payslipResponseSchema,
  payslipYearResponseSchema,
  readPayslipMessage,
  readPayslipSave,
  type EmployeeSalaryBody,
  type PayslipAnswer,
  type PayslipMessage,
  type PayslipPayBody,
  type PayslipReopenBody,
  type PayslipSaveBody,
  type PayslipYear,
} from './payslips.ts'
import { readSalaryRecord, type SalaryRecord } from './salary.ts'
import {
  readCalculation,
  readOrderReturns,
  readReturn,
  readReturnable,
  readReturnList,
  readReturnWrite,
  RETURN_ASK_TIMEOUT_MS,
  RETURN_WRITE_TIMEOUT_MS,
  type Calculation,
  type RefundBody,
  type ReturnCreateBody,
  type ReturnDeclineBody,
  type ReturnLabelBody,
  type ReturnLineAction,
  type ReturnListParams,
  type ReturnListResult,
  type ReturnProcessBody,
  type ReturnRecord,
  type Returnable,
  type ReturnWriteResult,
} from './returns.ts'
import {
  readInvoiceList,
  type InvoiceListParams,
  type InvoiceListResponse,
} from './invoices.ts'
import {
  readSageOrderDetail,
  readSageOrderList,
  type SageOrderDetail,
  type SageOrderExportParams,
  type SageOrderListParams,
  type SageOrderListResponse,
} from './sageOrders.ts'
import {
  readSageStockDetail,
  readSageStockList,
  type SageStockDetail,
  type SageStockExportParams,
  type SageStockListParams,
  type SageStockListResponse,
} from './sageStock.ts'
import {
  readPriceCustomers,
  readPriceCustomersWrite,
  readPriceHistory,
  readPriceList,
  readPriceLists,
  readRecalc,
  readPrices,
  readPriceWrite,
  type PriceCustomersResponse,
  type PriceCustomersWriteResponse,
  type PriceHistoryResponse,
  type PriceInput,
  type RecalcResponse,
  type PriceKind,
  type PriceListParams,
  type PriceListResponse,
  type PriceListsResponse,
  type PricesParams,
  type PricesResponse,
  type PriceWriteResponse,
} from './pricing.ts'
import {
  readSageContactHistory,
  readSageCustomerDetail,
  readSageCustomerList,
  readSageTransactions,
  type SageCustomerDetail,
  type SageCustomerExportParams,
  type SageCustomerListParams,
  type SageCustomerListResponse,
  type SageContactHistoryResponse,
  type SageTransactionParams,
  type SageTransactionsResponse,
} from './sageCustomers.ts'
import {
  buildImportForm,
  readImportPlan,
  readImportProgress,
  type ProductImportOptions,
  type ProductImportPlan,
  type ProductImportProgress,
} from './productImport.ts'
import {
  buildStaffImportForm,
  readStaffImport,
  type StaffImportAnswer,
  type StaffImportOptions,
} from './staffImport.ts'
import {
  readAttendanceRequestList,
  readAttendanceRequestPreview,
  readAttendanceRequestWrite,
  type AttendanceRequest,
  type AttendanceRequestBody,
  type AttendanceRequestList,
  type AttendanceRequestListParams,
  type AttendanceRequestPreview,
} from './attendanceRequests.ts'
import {
  readSalesOverview,
  type SalesOverview,
  type SalesExportParams,
  type SalesOverviewParams,
} from './salesOverview.ts'
import {
  productSalesOrdersSchema,
  productSalesResponseSchema,
  type ProductSalesOrders,
  type ProductSalesOrdersParams,
  type ProductSales,
  type ProductSalesParams,
} from './productSales.ts'
import {
  buildHolidayImportForm,
  readHolidayImport,
  type HolidayImportAnswer,
  type HolidayImportOptions,
} from './holidayImport.ts'

/**
 * Every backend endpoint the app calls lives in this one file: the path,
 * the Zod schema for its response, and the function that performs the
 * request. Redux thunks (src/app/store/*Slice.ts) call these functions —
 * nothing else in the app talks to `apiClient` directly.
 *
 * Paths are relative to `VITE_API_BASE_URL` (see src/config/env.ts).
 * Add a new endpoint here: path in `ENDPOINTS`, schema below, function in
 * `api`.
 */
import {
  readDeliveryList,
  readDeliveryWrite,
  readDetailFields,
  readProductOperations,
  readOperationsWrite,
  type DetailFields,
  type DeliveryCreateBody,
  type DeliveryUpdateBody,
  type ProductDeliveryList,
  type ProductDeliveryParams,
  type ProductOperations,
  type OperationsPatchBody,
} from './productOperations.ts'
import {
  readNoteList,
  readNoteWrite,
  type NoteCreateBody,
  type NoteUpdateBody,
  type ProductNoteList,
  type ProductNoteParams,
} from './productNotes.ts'
import { readProductRevise, type ProductReviseResult } from './productRevise.ts'
import {
  readSupplierList,
  readSupplierWrite,
  type Supplier,
  type SupplierList,
  type SupplierListParams,
  type SupplierUpdateBody,
} from './suppliers.ts'

export const ENDPOINTS = {
  /** `GET` the labels, groups, types and choices of a product's details and purchasing fields. */
  productDetailFields: '/product-details/fields',
  productDetailVariants: '/product-details/variants',
  productShopifyFields: '/product-details/shopify-fields',
  cronJobs: {
    /** `GET` every scheduled job: switched on or off, working or not. */
    list: '/cron-jobs',
    /** `GET` one job and the log of its calls. */
    detail: (key: string) => `/cron-jobs/${encodeURIComponent(key)}`,
  },
  emailLog: {
    /** `GET` one page of every email the CRM sent (or tried to), newest first. */
    list: '/email-log',
    /** `GET` the kinds of email, for the type filter. */
    types: '/email-log/types',
    /** `GET` one email with its HTML copy (when it has one). */
    item: (id: string | number) => `/email-log/${encodeURIComponent(String(id))}`,
  },
  emailTemplates: {
    /** `GET` every email, grouped into those sent to staff and to admin & HR. */
    list: '/email-templates',
    /** `GET` one email; `PATCH` changes only the fields sent. */
    item: (key: string) => `/email-templates/${encodeURIComponent(key)}`,
    /** `POST` the unsaved fields; answers the email's `html`. */
    preview: (key: string) => `/email-templates/${encodeURIComponent(key)}/preview`,
    /** `POST` sends a test to the signed-in person. */
    test: (key: string) => `/email-templates/${encodeURIComponent(key)}/test`,
    /** `POST` puts the original wording back. */
    reset: (key: string) => `/email-templates/${encodeURIComponent(key)}/reset`,
  },
  auth: {
    requestOtp: '/auth/otp/request',
    verifyOtp: '/auth/otp/verify',
    google: '/auth/google',
    /** `GET` the signed-in user (and their permissions): 200 = signed in, 401 = not. */
    me: '/auth/me',
    /** `GET` this session's CSRF token (`csrf_token`); sent as `X-CSRF-Token` on every change. */
    csrf: CSRF_PATH,
    logout: '/auth/logout',
    /** `POST` ends every session of this account (`?keep_this_device=true` keeps this one). */
    logoutAll: '/auth/logout-all',
    /** `POST` — an admin logs in as another user (body `{ reason }`); `userId` is their UUID. */
    switchUser: (userId: string) => `/auth/switch/${encodeURIComponent(userId)}`,
    /** `POST` (no body) — ends the switch: the admin is signed in again. */
    switchBack: '/auth/switch-back',
  },
  shops: {
    list: '/shops',
  },
  suppliers: {
    /** `GET` the suppliers, most used first (the picker). */
    list: '/suppliers',
    /** `PUT` adds or changes one supplier; the code is the Sage account code, or a new one. */
    one: (code: string) => `/suppliers/${encodeURIComponent(code)}`,
  },
  users: {
    list: '/users',
    create: '/users',
    /** `GET` one user; `id` is the user's UUID. */
    detail: (id: string) => `/users/${encodeURIComponent(id)}`,
    /** `GET` one user's change history; `id` is the user's UUID. */
    activity: (id: string) => `/users/${encodeURIComponent(id)}/activity`,
    /** `PUT` — update a user's details, role, status and store access; `id` is the UUID. */
    update: (id: string) => `/users/${encodeURIComponent(id)}`,
    /** `DELETE` — soft delete: deactivated and hidden, its activity history is kept. */
    remove: (id: string) => `/users/${encodeURIComponent(id)}`,
    /** `PUT` — switch the email reminders of one or more users on or off (body `{ user_ids, enabled }`). */
    reminders: '/users/reminders',
    /** `POST` — sends the welcome email: body `{}` (everyone waiting) or `{ user_ids }`. */
    welcomeEmails: '/users/welcome-emails',
  },
  roles: {
    list: '/roles',
    /** `GET` the roles; `POST` adds one. `PUT` on `detail` — saves a role's permissions (`{ permissions: { area: { view, manage } } }`). */
    detail: (role: string) => `/roles/${encodeURIComponent(role)}`,
    /** `PATCH` — saves one switch pair (`{ view, manage }`) of one area of a role. */
    permission: (role: string, area: string) =>
      `/roles/${encodeURIComponent(role)}/permissions/${encodeURIComponent(area)}`,
  },
  hr: {
    /** `GET` the signed-in person's own profile (account, employment, tax, emergency contact, PIN status). */
    profile: '/hr/profile',
    /** `POST` — email a one-time code, to view or change a security PIN. */
    pinRequest: '/hr/pin/request',
    /** `POST` — check that code, then show the PIN or set the new one. */
    pinVerify: '/hr/pin/verify',
    /** `GET` the attendance calendar — an administrator sees every employee, anyone else only their own days. */
    attendance: '/hr/attendance',
    /** `GET` the monthly grid: one row per employee, one column per day, with each row's total hours. */
    attendanceMonthly: '/hr/attendance/monthly',
    /** `GET` the month's grid as a file (`format=xlsx|csv`, the grid's filters, no paging). */
    attendanceMonthlyExport: '/hr/attendance/monthly/export',
    /** `GET` one employee's days as a file (`employee`, `date_from`, `date_to`, `status`, `format`). */
    attendanceExport: '/hr/attendance/export',
    /** `GET` one employee's day (`employee`, `date`): its `missing_taps`. */
    attendanceDetails: '/hr/attendance/details',
    /** `POST` one tap HR adds (`{ employee, action, punched_at, reason }`). */
    attendancePunches: '/hr/attendance/punches',
    /** `GET` the signed-in person's own attendance for a date range, with their current punch state. */
    attendanceMe: '/hr/attendance/me',
    /** `GET` the whole HRMS settings page in one call (`?year=` picks the holidays). Admins only. */
    settings: '/hr/settings',
    /** `PUT` one role's working days and hours. */
    settingsRole: (role: string) => `/hr/settings/roles/${encodeURIComponent(role)}`,
    /** `PUT` the overtime and short-hours grace. */
    settingsGeneral: '/hr/settings/general',
    /** `POST` a new holiday. */
    holidays: '/hr/holidays',
    /** `GET` a year's holidays as a file (`?year=`). */
    holidaysExport: '/hr/holidays/export',
    /** `POST` a holidays file (multipart `file`, `dry_run`, `existing`). */
    holidaysImport: '/hr/holidays/import',
    /** The holiday on this date (`YYYY-MM-DD`): `PUT` renames it, `DELETE` removes it. */
    holiday: (date: string) => `/hr/holidays/${encodeURIComponent(date)}`,
    /** `GET` every employee's leave requests (HR / administrators); `POST` applies for leave. */
    leave: '/hr/leave',
    /** `GET` every employee's leave as a CSV file, with the list's filters and no paging. */
    leaveExport: '/hr/leave/export',
    /** `GET` the signed-in person's own balances and requests (`?year=`). */
    leaveMe: '/hr/leave/me',
    /** `GET` one employee's balances and requests (`ref` = employee code or CRM user id; HR / administrators). */
    leaveEmployee: (ref: string) => `/hr/leave/employees/${encodeURIComponent(ref)}`,
    /** `POST` (or `PUT`) adds a leave type in HRMS settings; it answers 405 to a `GET`. */
    leaveTypes: '/hr/settings/leave-types',
    /** `PUT` — edits one leave type; only the fields sent change, the code never does. */
    leaveType: (code: string) => `/hr/settings/leave-types/${encodeURIComponent(code)}`,
    /** `GET` the payroll page: one row per employee for a week or month (administrators). */
    payroll: '/hr/payroll',
    /** `GET` the same payroll as a CSV file. */
    payrollExport: '/hr/payroll/export',
    /** `POST` sets one or many employees to Confirmed or Not confirmed. */
    payrollConfirm: '/hr/payroll/confirm',
    /** `POST` a staff CSV (multipart) — checked with `dry_run=true`, imported with `false`. */
    importEmployees: '/hr/import/employees',
    /** `GET` one employee's payroll and every day of the period (`ref` = employee ID or CRM user ID). */
    payrollEmployee: (ref: string) => `/hr/payroll/employees/${encodeURIComponent(ref)}`,
    /** `GET` one employee's payroll as a CSV file (same period words, no paging). */
    payrollEmployeeExport: (ref: string) =>
      `/hr/payroll/employees/${encodeURIComponent(ref)}/export`,
    /** `GET` / `PUT` one employee's payslip for a month (`ref` = employee ID). */
    payslip: (ref: string) => `/hr/payroll/payslips/${encodeURIComponent(ref)}`,
    /** `GET` the payslip as a PDF file (a draft until the month is paid). */
    payslipPdf: (ref: string) => `/hr/payroll/payslips/${encodeURIComponent(ref)}/pdf`,
    /** `POST` marks a month as paid, for one or many employees. */
    payslipsPay: '/hr/payroll/payslips/pay',
    /** `POST` reopens a paid month (a reason is needed). */
    payslipsReopen: '/hr/payroll/payslips/reopen',
    /** `GET` one employee's months for a year. */
    employeePayslips: (ref: string) =>
      `/hr/payroll/employees/${encodeURIComponent(ref)}/payslips`,
    /** `PUT` the employee record (salary and pay type are sent from Payroll). */
    employee: (ref: string) => `/hr/employees/${encodeURIComponent(ref)}`,
    /** `DELETE` a planned salary change, named by the day it starts. */
    salaryChange: (ref: string, startsOn: string) =>
      `/hr/employees/${encodeURIComponent(ref)}/salary-changes/${encodeURIComponent(startsOn)}`,
    /** `GET` / `PUT` the payroll settings (the overtime rate). */
    payrollSettings: '/hr/payroll/settings',
    /** `GET` everyone's manual-hours requests (HR) / `POST` a new request. */
    attendanceRequests: '/hr/attendance/requests',
    /** `GET` the signed-in person's own manual-hours requests. */
    attendanceRequestsMe: '/hr/attendance/requests/me',
    /** `POST` — the live total of a request before it is sent. */
    attendanceRequestsPreview: '/hr/attendance/requests/preview',
    /** `POST` — `action` is `approve`, `reject` (needs a reason) or `cancel`. */
    attendanceRequestAction: (id: string, action: 'approve' | 'reject' | 'cancel') =>
      `/hr/attendance/requests/${encodeURIComponent(id)}/${action}`,
    /** `POST` — counts the days of a request before it is sent. */
    leavePreview: '/hr/leave/preview',
    /** `GET` one request with its timeline; `PUT` corrects it (a `change_reason` is required). */
    leaveItem: (id: string) => `/hr/leave/${encodeURIComponent(id)}`,
    /** `POST` — `action` is `approve`, `reject` or `cancel` (body `{ note? }`). */
    leaveAction: (id: string, action: 'approve' | 'reject' | 'cancel') =>
      `/hr/leave/${encodeURIComponent(id)}/${action}`,
  },
  activity: {
    list: '/activity',
    /** Distinct action names with counts — feeds the action dropdown. */
    actions: '/activity/actions',
  },
  invoices: {
    /** `GET` one page of the Sage 50 invoices (`/api/sage/invoices`), filtered, sorted and paged server-side. */
    list: '/sage/invoices',
    /** `GET` one invoice in full, by its number (`/api/sage/invoices/649409`). */
    detail: (number: string) => `/sage/invoices/${encodeURIComponent(number)}`,
  },
  sageOrders: {
    /** `GET` one page of the Sage 50 sales orders (`/api/sage/orders`), with `totals` and `status_counts`. */
    list: '/sage/orders',
    /** `GET` the orders matching the filters (or the chosen order numbers) as a CSV file — one row per order line or per order. */
    export: '/sage/orders/export',
    /** `GET` one order in full, by its number (`/api/sage/orders/71103`): customer, addresses, lines, amounts and the invoices raised. */
    detail: (orderNumber: string) => `/sage/orders/${encodeURIComponent(orderNumber)}`,
  },
  pricing: {
    /** `GET` price lists / customer price sets (`/api/pricing/lists`); `POST` creates a list. */
    lists: '/pricing/lists',
    /** `GET` one list; `PATCH`/`PUT` renames it, sets its note or switches it on or off. */
    list: (code: string) => `/pricing/lists/${encodeURIComponent(code)}`,
    /** `GET` a list's prices; `PUT` adds or changes up to 500; `DELETE` ends one. */
    prices: (code: string) => `/pricing/lists/${encodeURIComponent(code)}/prices`,
    /** `POST` recalculates the cost- and retail-based prices (`dry_run` true only lists what would change). */
    recalculate: (code: string) =>
      `/pricing/lists/${encodeURIComponent(code)}/recalculate`,
    /** `GET` the customers on a list; `POST` adds or removes some. */
    customers: (code: string) => `/pricing/lists/${encodeURIComponent(code)}/customers`,
    /** `GET` what was changed in the CRM, newest first. */
    history: (code: string) => `/pricing/lists/${encodeURIComponent(code)}/history`,
  },
  sageStock: {
    /** `GET` one page of the Sage 50 stock items (`/api/sage/stock`), with `totals` and `tab_counts`. */
    list: '/sage/stock',
    /** `GET` the stock items matching the filters (or the chosen stock codes) as a CSV file. */
    export: '/sage/stock/export',
    /** `GET` one stock item in full, by its stock code (`/api/sage/stock/ABS01`): levels, prices, price lists, monthly sales, web and Shopify. */
    detail: (stockCode: string) => `/sage/stock/${encodeURIComponent(stockCode)}`,
  },
  sageCustomers: {
    /** `GET` one page of the Sage 50 customers (`/api/sage/customers`), with `totals` and `tab_counts`. */
    list: '/sage/customers',
    /** `GET` the customers matching the filters (or the chosen account references) as a CSV file. */
    export: '/sage/customers/export',
    /** `GET` one customer in full: credit control, aged debt, addresses, activity, recent documents. */
    detail: (accountRef: string) => `/sage/customers/${encodeURIComponent(accountRef)}`,
    /** `GET` the customer's sales ledger (a statement), filtered and paged. */
    transactions: (accountRef: string) =>
      `/sage/customers/${encodeURIComponent(accountRef)}/transactions`,
    /** `GET` the calls, letters, emails and meetings logged against the account, newest first. */
    contactHistory: (accountRef: string) =>
      `/sage/customers/${encodeURIComponent(accountRef)}/contact-history`,
  },
  orders: {
    /** `GET` the list; `POST` creates an order. */
    list: '/orders',
    /** `GET` one order, `PATCH` updates it. `ref` is the order number (17516) — add `shop` when two stores could share one. */
    detail: (ref: string) => `/orders/${encodeURIComponent(ref)}`,
    /** `GET` one order's change history; `id` is its CRM UUID. */
    activity: (id: string) => `/orders/${encodeURIComponent(id)}/activity`,
    /** `GET` the orders as a Shopify-format CSV file (no paging: one call returns every match). */
    export: '/orders/export',
    /** `GET` the sales channels with their order counts (`from`, `to`, `shop`). */
    channels: '/orders/channels',
    /** `GET` the figures for the cards above the list (`summary.cards`, `statuses`, `channels`), for the same filters as the list. */
    summary: '/orders/summary',
    /** `GET` the order's returns (`refresh=true` re-reads Shopify first); `POST` creates a return. */
    returns: (ref: string) => `/orders/${encodeURIComponent(ref)}/returns`,
    /** `GET` what can still be returned, with Shopify's return reasons. */
    returnable: (ref: string) => `/orders/${encodeURIComponent(ref)}/returnable`,
    /** `POST` Shopify's figures for a return that isn't created yet. Saves nothing. */
    returnsCalculate: (ref: string) =>
      `/orders/${encodeURIComponent(ref)}/returns/calculate`,
    /** `POST` a refund without a return. **Moves money**; needs an `Idempotency-Key` header. */
    refunds: (ref: string) => `/orders/${encodeURIComponent(ref)}/refunds`,
    /** `POST` Shopify's figures for such a refund. Saves nothing. */
    refundsCalculate: (ref: string) =>
      `/orders/${encodeURIComponent(ref)}/refunds/calculate`,
  },
  returns: {
    /** `GET` every return (paged, filtered, with `counts` per status). */
    list: '/returns',
    /** `GET` one return. `ref`: the return's id, its Shopify id or its name ("18375-R1"). */
    detail: (ref: string) => `/returns/${encodeURIComponent(ref)}`,
    /** The buttons: one `POST` each. */
    action: (
      ref: string,
      action:
        | 'approve'
        | 'decline'
        | 'label'
        | 'restock'
        | 'process'
        | 'cancel'
        | 'close'
        | 'reopen',
    ) => `/returns/${encodeURIComponent(ref)}/${action}`,
    /** `POST` the refund Shopify would make when processing. Saves nothing. */
    processCalculate: (ref: string) =>
      `/returns/${encodeURIComponent(ref)}/process/calculate`,
  },
  customers: {
    list: '/customers',
    /** `ref` is the customer's UUID, Shopify ID or email. */
    detail: (ref: string) => `/customers/${encodeURIComponent(ref)}`,
    /** `GET` one customer's change history; `id` is the customer's CRM UUID. */
    activity: (id: string) => `/customers/${encodeURIComponent(id)}/activity`,
    /** `PUT` sets or resets the customer's website login password (`ref`: UUID, Shopify ID or email). */
    password: (ref: string) => `/customers/${encodeURIComponent(ref)}/password`,
    /**
     * `GET` the customers as a CSV file. Plural, like `/products/export` and the rest of this group:
     * the singular `/customer/export` the request first named answers 404 "Not Found".
     */
    export: '/customers/export',
    /** `POST` a customers CSV (multipart): checks it (`dry_run`) or starts the import. */
    import: '/customers/import',
    /** `GET` how a started import is going; `id` is the `import_id` its plan answered with. */
    importStatus: (id: string) => `/customers/import/${encodeURIComponent(id)}`,
  },
  inventory: {
    /** `GET` the stock list (paged, with `totals` and the stores' `locations`). */
    list: '/inventory',
    /** `GET` the stock history (paged). */
    history: '/inventory/history',
    /** `GET` what a stock change offers: the reasons (with their direction), the quantities and the two modes. */
    reasons: '/inventory/reasons',
    /** `ref` is a variant's id: `GET` its stock by location, `PUT` sets quantities ("Set to"). */
    detail: (ref: string) => `/inventory/${encodeURIComponent(ref)}`,
    /** `POST` adds or removes an amount ("Adjust by"). */
    adjust: (ref: string) => `/inventory/${encodeURIComponent(ref)}/adjust`,
    /** `GET` the state of one stock change on its way to Shopify. */
    adjustment: (id: string) => `/inventory/adjustments/${encodeURIComponent(id)}`,
    /**
     * `POST` a Shopify → CRM stock check of a store (`dry_run`, `shop`). It runs at once and answers with
     * the counts; nothing is changed in Shopify, and `dry_run=true` saves nothing in the CRM either.
     */
    sync: '/inventory/sync',
  },
  access: {
    /** `GET` the locked products (paged); `POST` locks products / gives customers the tags / sets the options. */
    locks: '/access/locks',
    /** `GET` every tag on products and customers; `PUT` adds / removes tags. */
    tags: '/access/tags',
    /** `product` is a CRM id, Shopify id or handle: `GET` who can see it, `PUT` adds / removes customers. */
    lockCustomers: (product: string) =>
      `/access/locks/${encodeURIComponent(product)}/customers`,
    /** `DELETE` takes the lock off one product (CRM id, Shopify id or handle). */
    lock: (product: string) => `/access/locks/${encodeURIComponent(product)}`,
    /** `PUT` adds / removes tags on customers. */
    customerTags: '/access/customers/tags',
  },
  collections: {
    /** `GET` one page of collections (search, type, sort, order, shop, page). */
    list: '/collections',
    /**
     * `GET` one collection with one page of its products; `PUT` changes it. `id` is its CRM UUID,
     * Shopify id or handle.
     */
    detail: (id: string) => `/collections/${encodeURIComponent(id)}`,
    /** `GET` one collection's change history; `id` is its CRM UUID. */
    activity: (id: string) => `/collections/${encodeURIComponent(id)}/activity`,
    /** `POST` `{ activity_ids: [1–100 line ids] }`: puts those CRM changes back in Shopify (a revise). */
    reviseActivity: (id: string) =>
      `/collections/${encodeURIComponent(id)}/activity/revise`,
    /** `POST` makes a collection in the store (and the CRM): manual (products) or smart (rules). */
    create: '/collections',
    /** `GET` the choices of a smart collection's conditions form (match, columns, sort orders). */
    ruleOptions: '/collections/rule-options',
    /**
     * `POST` the products that WOULD match a set of conditions, before the collection exists (the
     * "Matching products" preview of Add collection). The backend answers `{ code, status, message,
     * items, total, page, page_size, total_pages, has_next }` — see `CollectionRulePreviewBody`.
     */
    previewRules: '/collections/rules/preview',
    /** `GET` one page of a collection's products. */
    products: (id: string) => `/collections/${encodeURIComponent(id)}/products`,
    /** `POST` moves products to new places in the collection's own order (`{ moves }`). */
    reorder: (id: string) => `/collections/${encodeURIComponent(id)}/products/reorder`,
    /** `POST` re-reads a collection and all its products from Shopify (nothing changes there). */
    refresh: (id: string) => `/collections/${encodeURIComponent(id)}/refresh`,
    /**
     * `GET` the metafields collections have in the store, in Shopify's pinned order (`input` says which
     * editor: `html` = rich text, `reference_list` = pick several entries); `POST` adds a new one.
     */
    metafieldDefinitions: '/collections/metafield-definitions',
    /** `GET` the entries a reference metafield can pick (the FAQ entries…), by name, with paging. */
    metaobjects: '/collections/metaobjects',
    /**
     * `GET` what deleting a collection would affect (call it before `DELETE …/{ref}`, which is the
     * `detail` address with the DELETE method): how many products come out of it, and whether it is
     * marked "Do not delete".
     */
    deleteCheck: (id: string) => `/collections/${encodeURIComponent(id)}/delete-check`,
  },
  sync: {
    /** `POST` starts a background products sync from Shopify (`days`, `shop`). */
    products: '/sync/products',
    /** `POST` syncs the collections from Shopify and answers when it is done (`all_products`, `shop`). */
    collections: '/sync/collections',
    /** `POST` starts a background import of orders (`mode` new | refresh, `days`, `query`, `shop`). */
    orders: '/sync/orders',
    /** `POST` starts a background sync of every customer of one store. */
    customers: '/sync/customers',
    /** `GET` the recent sync runs (progress and result). */
    status: '/sync/status',
  },
  products: {
    list: '/products',
    /** `GET` how the products sold in a period (the Analytics page). */
    salesOverview: '/products/sales/overview',
    /** `GET` the Analytics report as a CSV file, built by the server. */
    salesExport: '/products/sales/export',
    /** `GET` the products as a Shopify-format CSV file (not JSON). */
    export: '/products/export',
    /** `POST` a Shopify-format CSV (multipart): checks it (`dry_run`) or starts the import. */
    import: '/products/import',
    /** `GET` how a started import is going; `id` is the `import_id` its plan answered with. */
    importStatus: (id: string) => `/products/import/${encodeURIComponent(id)}`,
    /** `ref` is the product's UUID or Shopify ID. */
    detail: (ref: string) => `/products/${encodeURIComponent(ref)}`,
    /** `id` is the product's CRM UUID (`PUT` edits it). */
    update: (id: string) => `/products/${encodeURIComponent(id)}`,
    /** `DELETE` removes the product (the backend archives it by default); `id` is its CRM UUID. */
    remove: (id: string) => `/products/${encodeURIComponent(id)}`,
    /** `POST` creates a product (in Shopify first, then read back into the CRM). */
    create: '/products',
    /** `POST` adds a custom field (metafield) by name and value, on the product or one variant. */
    customFields: (id: string) => `/products/${encodeURIComponent(id)}/custom-fields`,
    /** `POST` attaches images/videos by public URL (`id` is the product's CRM UUID). */
    media: (id: string) => `/products/${encodeURIComponent(id)}/media`,
    /**
     * `POST` a picture chosen from the computer (multipart form: `files`, `shop`); the answer's
     * `items[0].url` is then sent as `image_url` of `POST /collections` or `PUT /collections/{ref}`
     * within a few minutes (a collection's picture, Add collection and its details page).
     */
    mediaUpload: '/products/media/upload',
    /** `POST` asks for a place to upload a file from the computer (`id` is the product's CRM UUID). */
    uploadTarget: (id: string) =>
      `/products/${encodeURIComponent(id)}/media/upload-target`,
    /** `PUT` saves the order of the product's images (`attachment_ids`, the first is the main one). */
    mediaOrder: (id: string) => `/products/${encodeURIComponent(id)}/media/order`,
    /** `DELETE` removes one media attachment (its CRM UUID) from the product. */
    mediaItem: (id: string, attachmentId: string) =>
      `/products/${encodeURIComponent(id)}/media/${encodeURIComponent(attachmentId)}`,
    /** Retry the latest failed or pending push of this product to its store. */
    push: (id: string) => `/products/${encodeURIComponent(id)}/push`,
    /** History of this product's pushes to its store, newest first. */
    sync: (id: string) => `/products/${encodeURIComponent(id)}/sync`,
    /** `GET` one product's sales: totals, trend, variants and top customers; `id` is its CRM UUID. */
    sales: (id: string) => `/products/${encodeURIComponent(id)}/sales`,
    /** `GET` every order with one product, filtered by variant and dates, a page at a time. */
    salesOrders: (id: string) => `/products/${encodeURIComponent(id)}/sales/orders`,
    /** `GET` everything recorded for one product, newest first: what changed, before / after, who, and where. */
    activity: (id: string) => `/products/${encodeURIComponent(id)}/activity`,
    /** `POST` `{ activity_ids: [1–100 line ids] }`: puts those CRM changes back (a revise). */
    reviseActivity: (id: string) => `/products/${encodeURIComponent(id)}/activity/revise`,
    /** `GET` Sage stock per variant, details, purchasing and what is missing (the Stock & deliveries tab). */
    operations: (id: string) => `/products/${encodeURIComponent(id)}/operations`,
    /** `GET` / `POST` the product's deliveries (stock on order). */
    deliveries: (id: string) => `/products/${encodeURIComponent(id)}/deliveries`,
    /** `PATCH` one delivery: what has arrived. A record only — stock is not changed. */
    delivery: (id: string, deliveryId: string) =>
      `/products/${encodeURIComponent(id)}/deliveries/${encodeURIComponent(deliveryId)}`,
    /** `GET` / `POST` the product's internal notes, pinned first then newest. */
    notes: (id: string) => `/products/${encodeURIComponent(id)}/notes`,
    /** `PATCH` or `DELETE` one note: change / pin it, or remove it. Its writer or an administrator only. */
    note: (id: string, noteId: string) =>
      `/products/${encodeURIComponent(id)}/notes/${encodeURIComponent(noteId)}`,
  },
} as const

// ---------------------------------------------------------------------------
// Schemas — the source of truth for response types (derive with z.infer)
// ---------------------------------------------------------------------------

// The signed-in user's schemas (`featureAccessSchema`, `authUserSchema`, `switchedBySchema`) live
// in `authSchemas.ts`, so the auth slice can use them without importing this file.

/**
 * `pin_change_required` is accepted on the user or beside it at the top of the answer; either one
 * being `true` is kept on the user, which is what the session holds.
 */
function withPinFlag<T extends { user: z.infer<typeof authUserSchema> }>(
  answer: T & { pin_change_required?: unknown },
): T {
  return answer.pin_change_required === true
    ? { ...answer, user: { ...answer.user, pin_change_required: true } }
    : answer
}

/*
 * Both sign-in calls send `remember_me`, from the login page's "Remember me" checkbox:
 * `true` = the backend issues a 30-day token, `false` (its default) = a 1-day one.
 */

/** `POST /auth/logout-all`: only the message is used, and the answer may have none. */
const logoutAllAnswerSchema = z
  .object({ message: z.string().catch('') })
  .catch({ message: '' })

const otpRequestResponseSchema = z.object({
  message: z.string(),
  expires_in_seconds: z.number().default(600),
  /**
   * Only sent by development backends, e.g. "No active user with this email
   * (this note only appears in development)." Production never includes it
   * (the generic message above deliberately doesn't reveal whether the
   * account exists).
   */
  dev_note: z.string().optional(),
})

// --- Shops (GET /shops) --------------------------------------------------------
// The stores the signed-in user may see, in dropdown order. Optional-ish fields
// are `.nullish()` so one missing value can't take the whole dropdown down.

const shopSchema = z.object({
  id: z.string(),
  /** Short store key, e.g. "polymer-uk" — what `shop=` filters take. */
  key: z.string().nullish(),
  name: z.string().nullish(),
  domain: z.string(),
  primary_domain: z.string().nullish(),
  currency: z.string().nullish(),
  timezone: z.string().nullish(),
  colour: z.string().nullish(),
  is_active: z.boolean().default(true),
  position: z.number().default(0),
  connected: z.boolean().default(true),
  products_count: z.number().default(0),
  last_synced_at: z.string().nullish(),
})

const shopListResponseSchema = z.object({
  items: z.array(shopSchema),
  total: z.number().default(0),
})

// --- Users (GET/POST /users) and roles (GET /roles) ---------------------------
// CRM staff accounts. They sign in with an emailed code or Google — no password.

export const USER_STATUSES = ['active', 'inactive'] as const
/** Polymer (`live`) or test accounts; set on the database only. */
export type UserType = 'live' | 'test'

const userItemSchema = z.object({
  // Sent on every row of the list too, for an admin only.
  /** The signed-in admin may "log in as" this user. */
  can_switch: z.boolean().nullish().catch(undefined),
  /** Why not, in the backend's words ("Administrators can't be switched to."). */
  switch_note: z.string().nullish().catch(undefined),
  /** "Polymer user" / "Test user", in the backend's words. */
  user_type_label: z.string().nullish().catch(undefined),
  id: z.string(),
  first_name: z.string().default(''),
  last_name: z.string().default(''),
  full_name: z.string().default(''),
  email: z.string(),
  phone: z.string().nullish(),
  /** The role's name (what `role=` filters and create/update take), e.g. "office". */
  role: z.string(),
  /** The role's display name, e.g. "Office". */
  role_label: z.string().nullish(),
  is_active: z.boolean(),
  google_linked: z.boolean().default(false),
  last_login_at: z.string().nullish(),
  created_at: z.string().nullish(),
  /** Who created the account: a name, or a user object — the field names are a guess to check in the Network tab. */
  created_by: z.unknown().nullish().catch(undefined),
  created_by_name: z.unknown().nullish().catch(undefined),
  /** Keys of the stores a non-admin user may see (admins see every store). */
  shop_keys: z.array(z.string()).default([]),
  /**
   * Whether this user gets the email reminders. The `PUT /users/reminders` spec doesn't say the
   * list carries it, so it is optional and the Email toggle starts off while it is missing —
   * the name is a guess to check in the Network tab.
   */
  reminders_enabled: z.boolean().nullish().catch(undefined),
  /** The staff number, e.g. "PBP-1003" — on the user itself or inside its `employee` block. */
  employee_code: z.string().nullish().catch(undefined),
  employee: z.object({ employee_code: z.string().nullish() }).nullish().catch(undefined),
  /** The welcome email has not been sent to this user yet. */
  welcome_pending: z.boolean().nullish().catch(undefined),
  welcome_email_sent_at: z.string().nullish().catch(undefined),
})

const userListResponseSchema = z.object({
  items: z.array(userItemSchema),
  /** Headline figures for the cards above the list (the answer's own `totals` block). */
  totals: z
    .object({
      users: z.number().nullish(),
      active: z.number().nullish(),
      inactive: z.number().nullish(),
      administrators: z.number().nullish(),
      other_staff: z.number().nullish(),
      roles: z.number().nullish(),
      /** Null until the database knows user types. */
      live_users: z.number().nullish(),
      test_users: z.number().nullish(),
      /** How many users haven't received their welcome email yet. */
      welcome_pending: z.number().nullish().catch(undefined),
    })
    .nullish(),
  page: z.number(),
  page_size: z.number(),
  total: z.number(),
  total_pages: z.number(),
  has_next: z.boolean(),
})

const userCreateResponseSchema = z.object({ user: userItemSchema })

/**
 * The `employee` block of a user and of `GET /hr/profile`: read leniently — every value is
 * `nullish` and each nested block is dropped (not fatal) if its shape ever differs, so one
 * missing value can't take the page down. The security PIN's own `pin` value is deliberately not
 * kept (unknown keys are stripped): only whether it is set, when, and its lock state are read. A
 * person sees their own PIN only after an emailed code (`api.hr.verifyPin`).
 */
const profileText = z.string().nullish()
const userEmployeeSchema = z.object({
  employee_code: profileText,
  employment_status: profileText,
  position: profileText,
  department: profileText,
  manager: z
    .object({ user_id: profileText, full_name: profileText, employee_code: profileText })
    .nullish()
    .catch(undefined),
  joining_date: profileText,
  leaving_date: profileText,
  date_of_birth: profileText,
  address: z
    .object({
      line1: profileText,
      line2: profileText,
      city: profileText,
      postcode: profileText,
    })
    .nullish()
    .catch(undefined),
  tax_code: profileText,
  ni_number: profileText,
  ni_number_masked: z.boolean().nullish().catch(undefined),
  ni_category: profileText,
  emergency_contact: z
    .object({ name: profileText, phone: profileText })
    .nullish()
    .catch(undefined),
  shift_start: profileText,
  late_grace_minutes: z.number().nullish().catch(undefined),
  /** A second contact at home (`PUT /hr/profile`'s `home_contact_name` / `_phone`). */
  home_contact: z
    .object({ name: profileText, phone: profileText })
    .nullish()
    .catch(undefined),
  /** Pay: the amount, how it is counted (`annual`…) and the backend's own words for it. */
  salary: z.number().nullish().catch(undefined),
  salary_type: profileText.catch(undefined),
  salary_text: profileText.catch(undefined),
  licence_number: profileText.catch(undefined),
  /** Working hours by day (`mon` → `{ start, end }`), as the backend keys them. */
  work_schedule: z
    .record(
      z.string(),
      z.object({ start: profileText, end: profileText }).nullish().catch(undefined),
    )
    .nullish()
    .catch(undefined),
  security_pin: z
    .object({
      is_set: z.boolean().nullish().catch(undefined),
      set_at: profileText,
      set_by: profileText,
      failed_attempts: z.number().nullish().catch(undefined),
      locked_until: profileText,
      /**
       * What the signed-in person may do with this PIN (`GET /users/{id}`, `GET /hr/employees/{ref}`):
       * `null` or missing hides the eye and Change PIN; `code_required` asks for the emailed code too
       * (HR); `reason_required` asks for a reason (5–300 characters). All of it is the backend's.
       */
      access: z
        .object({
          can_view: z.boolean().nullish().catch(undefined),
          can_change: z.boolean().nullish().catch(undefined),
          reason_required: z.boolean().nullish().catch(undefined),
          code_required: z.boolean().nullish().catch(undefined),
        })
        .nullish()
        .catch(undefined),
    })
    .nullish()
    .catch(undefined),
  updated_at: profileText,
})

/**
 * `GET /users/{user_id}`: the list's fields plus what only the full record carries. Read
 * leniently — the optional parts are `nullish` (and `permissions` is dropped, not fatal, if
 * its shape ever differs) so one missing value can't take the page down.
 */
const userDetailSchema = userItemSchema.extend({
  updated_at: z.string().nullish(),
  reminder_emails: z.boolean().nullish().catch(undefined),
  employee_code: z.string().nullish(),
  /** Employment, personal, tax, emergency-contact and PIN-status details (the PIN itself is never kept). */
  employee: userEmployeeSchema.nullish().catch(undefined),
  /** The user's access by area (`products`, `users`…), as at sign-in. */
  permissions: z.record(z.string(), featureAccessSchema).nullish().catch(undefined),
})

/** The answer is the user, or the user wrapped as `{ user }` / `{ result }`. */
const userDetailResponseSchema = z.union([
  z.object({ user: userDetailSchema }).transform((answer) => answer.user),
  z.object({ result: userDetailSchema }).transform((answer) => answer.result),
  userDetailSchema,
])

/**
 * What `PUT /users/{user_id}` answers. The spec gives no answer, so it is read leniently: the
 * updated user (bare, `{ user }` or `{ result }`) when there is one, and a `message` if any.
 */
const userUpdateAnswerSchema = z.object({ message: z.string().nullish() })

/** What `PUT /users/reminders` answers (the spec gives none; only a message is used, if any). */
const userRemindersAnswerSchema = z.object({ message: z.string().nullish() })

const countOf = z
  .number()
  .nullish()
  .catch(null)
  .transform((value) => value ?? 0)
const textOf = z
  .string()
  .nullish()
  .catch(null)
  .transform((value) => value ?? '')

/** What `POST /users/welcome-emails` answers (read leniently, at the top or under `result`). */
const welcomeEmailsAnswerSchema = z.object({
  message: textOf,
  sent: countOf,
  failed: countOf,
  skipped: countOf,
  remaining: countOf,
  people: z
    .array(
      z.object({
        name: textOf,
        email: textOf,
        result: textOf,
        reason: textOf,
      }),
    )
    .nullish()
    .catch(null)
    .transform((list) => list ?? []),
})
export type WelcomeEmailsAnswer = z.infer<typeof welcomeEmailsAnswerSchema>

/** What deleting a user answers (the spec says nothing; only a message is used, if there is one). */
const userDeleteAnswerSchema = z.object({ message: z.string().nullish() })

const roleSchema = z.object({
  name: z.string(),
  label: z.string(),
  description: z.string().nullish(),
  is_system: z.boolean().default(false),
  users_count: z.number().default(0),
  /** What the role may do, area by area (`GET /roles`); read by `readAreaAccess`. */
  permissions: z.unknown().nullish().catch(undefined),
  /** `false`: the switches must not be shown for this role. */
  can_edit: z.boolean().nullish().catch(undefined),
})

const roleListResponseSchema = z.object({ items: z.array(roleSchema) })

const profileSchema = z.object({
  user_id: profileText,
  employee_code: profileText,
  first_name: profileText,
  last_name: profileText,
  full_name: profileText,
  initials: profileText,
  email: profileText,
  phone: profileText,
  role: profileText,
  role_label: profileText,
  is_active: z.boolean().nullish().catch(undefined),
  last_login_at: profileText,
  created_at: profileText,
  employee: userEmployeeSchema.nullish().catch(undefined),
  editable_fields: z.array(z.string()).nullish().catch(undefined),
})

const profileResponseSchema = z.object({
  message: profileText,
  profile: profileSchema,
})

export type Profile = z.infer<typeof profileSchema>

// --- The security PIN, behind an emailed code ---------------------------------------------------

/** What the code is for: `view` shows the PIN, `change` sets a new one. */
export type PinAction = 'view' | 'change'

/** Body of `POST /hr/pin/request`. */
export interface PinRequestBody {
  action: PinAction
  user_id: string
}

/**
 * Body of `POST /hr/pin/verify`. `view` answers the PIN; `check` (Change PIN, Verify code) only
 * tells whether the code is valid and does not use it up; `change` (Set PIN) sends the same code
 * with `new_pin` (4 digits, not the current PIN).
 */
export interface PinVerifyBody {
  action: PinAction | 'check'
  /** The emailed code; left out when the backend says none is needed (administrators). */
  code?: string
  user_id: string
  new_pin?: string
  /** `change` for another person's PIN: the same PIN again. */
  confirm_pin?: string
  /** Why the PIN is viewed or changed (5–300 characters) when the backend asks for one. */
  reason?: string
}

const optionalNumber = z.number().nullish().catch(undefined)

/**
 * The answer to a code request. Unknown keys are stripped on purpose — a `dev_code` (the code
 * itself) is never read, so it can't be shown or kept.
 */
const pinCodeSchema = z.object({
  sent_to: profileText,
  expires_in_seconds: optionalNumber,
  resend_after_seconds: optionalNumber,
})
const pinRequestAnswerSchema = z.object({
  message: profileText,
  code: pinCodeSchema.nullish().catch(undefined),
  result: pinCodeSchema.nullish().catch(undefined),
})

const pinVerifyAnswerSchema = z.object({
  message: profileText,
  result: z
    .object({
      pin: z
        .union([z.string(), z.number().transform(String)])
        .nullish()
        .catch(undefined),
      show_seconds: optionalNumber,
      change_required: z.boolean().nullish().catch(undefined),
      /** `check`: whether the code may be used for Set PIN, and for how long. */
      code_valid: z.boolean().nullish().catch(undefined),
      expires_in_seconds: optionalNumber,
    })
    .nullish()
    .catch(undefined),
})

export interface PinCodeSent {
  message: string
  sentTo: string
  expiresInSeconds: number | null
  resendAfterSeconds: number | null
}

export interface PinVerified {
  message: string
  /** The PIN, when the answer carries it. */
  pin: string
  /** How long the PIN may stay on screen. */
  showSeconds: number | null
  changeRequired: boolean
  /** `check`: false when the backend says the code can't be used (null when it doesn't say). */
  codeValid: boolean | null
  /** `check`: how long the code still works. */
  codeExpiresInSeconds: number | null
}

/**
 * The text fields `PUT /hr/profile` takes — the API's own names, the same ones the profile's
 * `editable_fields` lists (dates as `YYYY-MM-DD`). Any subset may be sent; only what changed is.
 * Which of them the person may change is the answer's `editable_fields`; the backend decides.
 */
export const PROFILE_UPDATE_FIELDS = [
  'first_name',
  'last_name',
  'phone',
  'address_line1',
  'address_line2',
  'city',
  'postcode',
  'emergency_name',
  'emergency_phone',
  'home_contact_name',
  'home_contact_phone',
  'date_of_birth',
  'tax_code',
  'ni_number',
  'ni_category',
  'status',
  'position',
  'department',
  'manager_user_id',
  'joining_date',
  'leaving_date',
  'security_pin',
] as const
export type ProfileUpdateField = (typeof PROFILE_UPDATE_FIELDS)[number]
/** Profile fields an empty text is refused for: `null` takes the value away instead. */
type ProfileClearableField =
  'manager_user_id' | 'date_of_birth' | 'joining_date' | 'leaving_date'
export type ProfileUpdateBody = Partial<
  Record<Exclude<ProfileUpdateField, ProfileClearableField>, string>
> & {
  /**
   * The manager's user id (a UUID) and the dates (`YYYY-MM-DD`): `null` takes the value away
   * (the API refuses an empty text for them).
   */
  manager_user_id?: string | null
  date_of_birth?: string | null
  joining_date?: string | null
  leaving_date?: string | null
  /** Clears a locked PIN (too many wrong tries). */
  unlock_security_pin?: boolean
}

/** What `PUT /hr/profile` answers: a message and the updated profile (read leniently). */
const profileUpdateAnswerSchema = z.object({
  message: profileText,
  profile: profileSchema.nullish().catch(undefined),
})

export type UserStatus = (typeof USER_STATUSES)[number]
export type UserItem = z.infer<typeof userItemSchema>
export type UserDetail = z.infer<typeof userDetailSchema>
export type UserListResponse = z.infer<typeof userListResponseSchema>
export type Role = z.infer<typeof roleSchema>

/** Query parameters accepted by `GET /users` (all optional). */
export interface UserListParams {
  /** Name or email. */
  search?: string
  /** A role name from `GET /roles`. */
  role?: string
  status?: UserStatus
  /** Left out for everyone. */
  user_type?: UserType
  /** `pending`: only the users still waiting for their welcome email. */
  welcome?: 'pending'
  page?: number
  /** 1–100. */
  page_size?: number
}

/**
 * Body of `PUT /users/{user_id}` — the spec lists every field, none marked required. The CRM
 * always sends the whole record with the changed value in it (`buildUserUpdateBody`), so it works
 * whether the backend replaces the user or only applies what is sent.
 */
export interface UserUpdateBody {
  first_name?: string
  last_name?: string
  email?: string
  /** A role name from `GET /roles`. */
  role?: string
  /** An empty string clears it. */
  phone?: string
  /** `false` deactivates the account (they can no longer sign in). */
  is_active?: boolean
  /** Keys of the stores a non-admin user may see. */
  shop_keys?: string[]
  reminder_emails?: boolean
  /** Only the employee details that change (the same fields as Add user). */
  employee?: UserCreateEmployee
}

/** Body of `POST /users`. */
export interface UserCreateBody {
  first_name: string
  last_name?: string
  email: string
  /** A role name from `GET /roles`. */
  role?: string
  phone?: string | null
  /** Stores a non-admin user may see. */
  shop_keys?: string[]
  /** Whether the new user gets the regular reminder emails. */
  reminder_emails?: boolean
  /** Employment, personal, tax, emergency-contact and PIN details — every one optional. */
  employee?: UserCreateEmployee
}

/** The `employee` block of `POST /users`: only what was filled in is sent. */
export interface UserCreateEmployee {
  position?: string
  department?: string
  /** The manager's user id (a UUID from `GET /users`); `null` takes the manager away. */
  manager_user_id?: string | null
  /** `yyyy-mm-dd`; `null` takes the date away (an empty text is refused). */
  joining_date?: string | null
  leaving_date?: string | null
  date_of_birth?: string | null
  address_line1?: string
  address_line2?: string
  city?: string
  postcode?: string
  tax_code?: string
  ni_number?: string
  ni_category?: string
  emergency_name?: string
  emergency_phone?: string
  /** `HH:mm`; `null` takes the time away. */
  shift_start?: string | null
  late_grace_minutes?: number
  /** Only for a new user (`POST /users`): the update calls refuse it (422) — use the PIN window. */
  security_pin?: string
  unlock_security_pin?: boolean
}

// --- Activity log (GET /activity, GET /activity/actions) -----------------------
// A record of what staff did in the CRM. `details` and `changes` are free-form
// JSON from the backend: they are only ever shown as text, never as markup.

export const ACTIVITY_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const

const activityUserSchema = z.object({
  id: z.string().nullish(),
  full_name: z.string().nullish(),
  email: z.string().nullish(),
  role: z.string().nullish(),
})

const activityItemSchema = z.object({
  id: z.number(),
  time: z.string(),
  user: activityUserSchema.nullish(),
  /** Machine name, e.g. "list_products" — what the `action` filter takes. */
  action: z.string(),
  /** A sentence, e.g. "Manav viewed the products list". */
  summary: z.string().default(''),
  method: z.string().nullish(),
  path: z.string().nullish(),
  entity_type: z.string().nullish(),
  entity_id: z.string().nullish(),
  entity_label: z.string().nullish(),
  /** Ready-to-show sentences of what changed ("Title: A → B"); empty for a page view. */
  change_lines: z.array(z.string()).nullish(),
  details: z.record(z.string(), z.unknown()).nullish(),
  changes: z.record(z.string(), z.unknown()).nullish(),
  status_code: z.number().nullish(),
  duration_ms: z.number().nullish(),
  ip: z.string().nullish(),
  device: z.string().nullish(),
})

const activityListResponseSchema = z.object({
  items: z.array(activityItemSchema),
  page: z.number(),
  page_size: z.number(),
  total: z.number(),
  total_pages: z.number(),
  has_next: z.boolean(),
})

// --- HR attendance -----------------------------------------------------------------------------
// `GET /hr/attendance` (an administrator: every employee, one row per employee per date, paged) and
// `GET /hr/attendance/me` (anyone: their own days, no paging, `employee` and `current` at the top).
// Read leniently — a missing figure is empty/0 — so a field the backend leaves out never fails the page.

/** The attendance statuses the list's `status` filter takes. */
export const ATTENDANCE_STATUSES = [
  'present',
  'late',
  'working',
  'on_break',
  'incomplete',
  'absent',
  'not_checked_in',
  'week_off',
  'holiday',
] as const
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number]

const attendanceEmployeeSchema = z.object({
  user_id: z.string().nullish(),
  employee_code: z.string().nullish(),
  full_name: z.string().nullish(),
  first_name: z.string().nullish(),
  initials: z.string().nullish(),
  role: z.string().nullish(),
  role_label: z.string().nullish(),
  position: z.string().nullish(),
  department: z.string().nullish(),
})

const attendanceBreakSchema = z.object({
  break_in_time: z.string().nullish(),
  break_out_time: z.string().nullish(),
  minutes: z.number().nullish(),
})

const attendanceLogSchema = z.object({
  id: z.number().nullish(),
  action: z.string().nullish(),
  label: z.string().nullish(),
  time: z.string().nullish(),
  at: z.string().nullish(),
  source: z.string().nullish(),
  recorded_by: z.string().nullish(),
  reason: z.string().nullish(),
  voided: z.boolean().nullish(),
  voided_at: z.string().nullish(),
  voided_by: z.string().nullish(),
  void_reason: z.string().nullish(),
})

const attendanceItemSchema = z.object({
  work_date: z.string(),
  weekday: z.string().nullish(),
  day_type: z.string().nullish(),
  holiday_name: z.string().nullish(),
  status: z.string().nullish(),
  status_label: z.string().nullish(),
  state: z.string().nullish(),
  state_label: z.string().nullish(),
  check_in_time: z.string().nullish(),
  check_out_time: z.string().nullish(),
  check_in_at: z.string().nullish(),
  check_out_at: z.string().nullish(),
  breaks: z.array(attendanceBreakSchema).nullish(),
  break_minutes: z.number().nullish(),
  worked_minutes: z.number().nullish(),
  worked: z.string().nullish(),
  punch_count: z.number().nullish(),
  is_late: z.boolean().nullish(),
  late_minutes: z.number().nullish(),
  expected_minutes: z.number().nullish(),
  expected: z.string().nullish(),
  overtime_minutes: z.number().nullish(),
  overtime: z.string().nullish(),
  is_overtime: z.boolean().nullish(),
  short_minutes: z.number().nullish(),
  is_short_hours: z.boolean().nullish(),
  /** late, overtime, short_hours, incomplete, worked_on_week_off, worked_on_holiday. */
  tags: z.array(z.string()).nullish(),
  /** Approved leave on the day, read as it comes (as in the monthly grid). */
  leave: z.unknown().optional(),
  log: z.array(attendanceLogSchema).nullish(),
  problems: z.array(z.string()).nullish(),
  employee: attendanceEmployeeSchema.nullish(),
  // A manual-hours request on the day, when the answer carries one (`readCellRequest`).
  request: z.unknown().optional(),
  manual_request: z.unknown().optional(),
  time_request: z.unknown().optional(),
  hours_request: z.unknown().optional(),
})

const attendanceTotalsSchema = z.object({
  days: z.number().nullish(),
  employees: z.number().nullish(),
  working_days: z.number().nullish(),
  week_off_days: z.number().nullish(),
  holiday_days: z.number().nullish(),
  present_days: z.number().nullish(),
  absent_days: z.number().nullish(),
  late_days: z.number().nullish(),
  incomplete_days: z.number().nullish(),
  worked_minutes: z.number().nullish(),
  worked: z.string().nullish(),
  break_minutes: z.number().nullish(),
  expected_minutes: z.number().nullish(),
  overtime_minutes: z.number().nullish(),
  overtime: z.string().nullish(),
  overtime_days: z.number().nullish(),
  short_hours_days: z.number().nullish(),
  working_days_note: z.string().nullish(),
})

const attendanceCurrentSchema = z.object({
  state: z.string().nullish(),
  state_label: z.string().nullish(),
  since: z.string().nullish(),
  since_at: z.string().nullish(),
  breaks_today: z.number().nullish(),
})

const attendanceListResponseSchema = z.object({
  message: z.string().nullish(),
  scope: z.string().nullish(),
  date_from: z.string().nullish(),
  date_to: z.string().nullish(),
  items: z.array(attendanceItemSchema),
  totals: attendanceTotalsSchema.nullish(),
  page: z.number().nullish(),
  page_size: z.number().nullish(),
  total: z.number().nullish(),
  total_pages: z.number().nullish(),
  has_next: z.boolean().nullish(),
})

const myAttendanceResponseSchema = z.object({
  message: z.string().nullish(),
  employee: attendanceEmployeeSchema.nullish(),
  current: attendanceCurrentSchema.nullish(),
  date_from: z.string().nullish(),
  date_to: z.string().nullish(),
  items: z.array(attendanceItemSchema),
  totals: attendanceTotalsSchema.nullish(),
})

export type AttendanceItem = z.infer<typeof attendanceItemSchema>
export type AttendanceEmployee = z.infer<typeof attendanceEmployeeSchema>
export type AttendanceTotals = z.infer<typeof attendanceTotalsSchema>
export type AttendanceCurrent = z.infer<typeof attendanceCurrentSchema>
export type AttendanceListResponse = z.infer<typeof attendanceListResponseSchema>
export type MyAttendanceResponse = z.infer<typeof myAttendanceResponseSchema>

/** `POST /hr/attendance/punches`: a tap HR adds for someone. */
export interface AttendancePunchBody {
  employee: string
  action: 'break_out' | 'check_out'
  /** `YYYY-MM-DDTHH:MM:00`, UK time. */
  punched_at: string
  reason: string
}

/** Query parameters of `GET /hr/attendance` (the dates are `YYYY-MM-DD`; at most 93 days). */
export interface AttendanceListParams {
  date_from?: string
  date_to?: string
  /** Employee ID (PBP-1001) or CRM user ID. */
  employee?: string
  /** Employee name or ID. */
  search?: string
  role?: string
  status?: AttendanceStatus
  page?: number
  /** 1–200 (the API's default is 50). */
  page_size?: number
}

// `GET /hr/attendance/monthly` (the Hours Overview grid): one row per employee with every day of the
// month. Someone without Attendance:view gets only their own row (`scope: 'own'`).

const monthDaySchema = z.object({
  date: z.string(),
  day: z.number().nullish(),
  weekday: z.string().nullish(),
  is_weekend: z.boolean().nullish(),
  holiday_name: z.string().nullish(),
  is_today: z.boolean().nullish(),
  is_future: z.boolean().nullish(),
})

const monthCellSchema = z.object({
  date: z.string(),
  day_type: z.string().nullish(),
  status: z.string().nullish(),
  /** The backend's wording of the status ("Week off"). */
  status_label: z.string().nullish(),
  /** "-" when the day has nothing to show; `note` then says why ("Before the joining date"). */
  label: z.unknown().optional(),
  note: z.unknown().optional(),
  /** How the backend wants the cell coloured: off, absent, short, incomplete, live, none… */
  tone: z.string().nullish(),
  /** The member's live state today (`on_break`, `working`…), when the backend sends one. */
  state: z.string().nullish(),
  state_label: z.string().nullish(),
  worked_minutes: z.number().nullish(),
  worked: z.string().nullish(),
  expected_minutes: z.number().nullish(),
  check_in_time: z.string().nullish(),
  check_out_time: z.string().nullish(),
  is_late: z.boolean().nullish(),
  tags: z.array(z.string()).nullish(),
  // Approved leave on the day. The shape isn't documented, so it is read as it comes.
  leave: z.unknown().optional(),
  leave_name: z.unknown().optional(),
  leave_type: z.unknown().optional(),
  // A manual-hours request on the day (HR → Hours requests). The field's name and shape aren't
  // documented, so it is read as it comes (`readCellRequest`) for the hover.
  request: z.unknown().optional(),
  manual_request: z.unknown().optional(),
  time_request: z.unknown().optional(),
  hours_request: z.unknown().optional(),
})

const monthRowSchema = z.object({
  employee: attendanceEmployeeSchema,
  is_active: z.boolean().nullish(),
  total_minutes: z.number().nullish(),
  total: z.string().nullish(),
  expected_minutes: z.number().nullish(),
  overtime_minutes: z.number().nullish(),
  present_days: z.number().nullish(),
  absent_days: z.number().nullish(),
  late_days: z.number().nullish(),
  days: z.array(monthCellSchema),
})

const monthTotalsSchema = z.object({
  total_minutes: z.number().nullish(),
  total: z.string().nullish(),
  members: z.number().nullish(),
  average_minutes: z.number().nullish(),
  average: z.string().nullish(),
  days_counted: z.number().nullish(),
  present_days: z.number().nullish(),
  absent_days: z.number().nullish(),
  late_days: z.number().nullish(),
  overtime_minutes: z.number().nullish(),
  overtime: z.string().nullish(),
})

const monthlyAttendanceResponseSchema = z.object({
  message: z.string().nullish(),
  scope: z.string().nullish(),
  month: z.string().nullish(),
  date_from: z.string().nullish(),
  date_to: z.string().nullish(),
  days: z.array(monthDaySchema),
  items: z.array(monthRowSchema),
  totals: monthTotalsSchema.nullish(),
  page: z.number().nullish(),
  page_size: z.number().nullish(),
  total: z.number().nullish(),
  total_pages: z.number().nullish(),
  has_next: z.boolean().nullish(),
})

export type MonthDay = z.infer<typeof monthDaySchema>
export type MonthCell = z.infer<typeof monthCellSchema>
export type MonthRow = z.infer<typeof monthRowSchema>
export type MonthTotals = z.infer<typeof monthTotalsSchema>
export type MonthlyAttendanceResponse = z.infer<typeof monthlyAttendanceResponseSchema>

export const MONTHLY_ATTENDANCE_SORTS = ['name', 'employee_code', 'total'] as const
export type MonthlyAttendanceSort = (typeof MONTHLY_ATTENDANCE_SORTS)[number]

/** Query parameters of `GET /hr/attendance/monthly` (all optional). */
export interface MonthlyAttendanceParams {
  /** `YYYY-MM` (the API's default is the current UK month). */
  month?: string
  /** Comma-separated employee IDs or CRM user IDs, at most 50. */
  employees?: string
  /** Employee name or ID, at most 80 characters. */
  search?: string
  role?: string
  sort?: MonthlyAttendanceSort
  order?: 'asc' | 'desc'
  page?: number
  /** 1–100 (the API's default is 20). */
  page_size?: number
}

export type AttendanceExportFormat = 'xlsx' | 'csv'

/** `GET /hr/attendance/export`: the employee page's dates and status, without paging. */
export type AttendanceExportParams = Omit<AttendanceListParams, 'page' | 'page_size'> & {
  format: AttendanceExportFormat
}

/** `GET /hr/attendance/monthly/export`: the grid's filters and sorting, without paging. */
export type MonthlyAttendanceExportParams = Omit<
  MonthlyAttendanceParams,
  'page' | 'page_size'
> & { format: AttendanceExportFormat }

// `GET /hr/settings`: each role's working days and hours, the overtime rules, a year's holidays and
// the fixed rules. All read only. With `ready: false` the settings are not set up yet, so every
// other part may be missing.
const hrRoleSettingsSchema = z.object({
  role: z.string(),
  role_label: z.string().nullish(),
  employees: z.number().nullish(),
  working_days: z.array(z.string()).nullish(),
  week_off_days: z.array(z.string()).nullish(),
  working_days_label: z.string().nullish(),
  daily_hours: z.number().nullish(),
  daily: z.string().nullish(),
  weekly: z.string().nullish(),
  shift_start: z.string().nullish(),
  late_grace_minutes: z.number().nullish(),
  configured: z.boolean().nullish(),
  updated_at: z.string().nullish(),
  updated_by: z.unknown(),
})

const hrGeneralSettingsSchema = z.object({
  overtime_grace_minutes: z.number().nullish(),
  short_hours_grace_minutes: z.number().nullish(),
  updated_at: z.string().nullish(),
  updated_by: z.unknown(),
})

const hrHolidaySchema = z.object({
  date: z.string(),
  weekday: z.string().nullish(),
  name: z.string(),
})

const hrSettingsSchema = z.object({
  message: z.string().nullish(),
  ready: z.boolean(),
  general: hrGeneralSettingsSchema.nullish(),
  roles: z.array(hrRoleSettingsSchema).nullish(),
  /** The leave types (each with `allowance_rule`), read by `readLeaveTypeSettings`. */
  leave_types: z.array(z.unknown()).nullish(),
  holidays: z
    .object({
      year: z.number().nullish(),
      week_off_days: z.string().nullish(),
      items: z.array(hrHolidaySchema),
      total: z.number().nullish(),
    })
    .nullish(),
  fixed: z
    .object({
      security_pin_length: z.number().nullish(),
      pin_max_attempts: z.number().nullish(),
      pin_lock_minutes: z.number().nullish(),
      max_open_shift_hours: z.number().nullish(),
      time_zone: z.string().nullish(),
      flow: z.string().nullish(),
    })
    .nullish(),
})

export type HrSettings = z.infer<typeof hrSettingsSchema>
export type HrRoleSettings = z.infer<typeof hrRoleSettingsSchema>

// The two saves. The server has applied the change by the time it answers, so a block that is
// missing or in another shape is read as null (the page then reads the settings again).
const hrRoleSavedSchema = z.object({
  message: z.string().nullish(),
  role: hrRoleSettingsSchema.nullish().catch(null),
})

const hrGeneralSavedSchema = z.object({
  message: z.string().nullish(),
  general: hrGeneralSettingsSchema.nullish().catch(null),
})

// Read like the saves above: the holiday is already added when the answer arrives.
const hrHolidaySavedSchema = z.object({
  message: z.string().nullish(),
  holiday: hrHolidaySchema.nullish().catch(null),
  /** Staff emailed about it (`holiday.emails_to`, or at the top); the message explains a 0. */
  emails_to: z.number().nullish().catch(null),
})

export type HrHoliday = z.infer<typeof hrHolidaySchema>
export type HrHolidaySaved = z.infer<typeof hrHolidaySavedSchema>
export type HrGeneralSettings = z.infer<typeof hrGeneralSettingsSchema>
export type HrRoleSaved = z.infer<typeof hrRoleSavedSchema>
export type HrGeneralSaved = z.infer<typeof hrGeneralSavedSchema>

/** Body of `PUT /hr/settings/roles/{role}`. */
export interface HrRoleScheduleBody {
  working_days: string[]
  /** In quarter hours. */
  daily_hours: number
  /** "HH:MM"; null clears it, left out it is not sent. */
  shift_start?: string | null
  late_grace_minutes: number
}

/** Body of `PUT /hr/settings/general`. */
export interface HrGeneralBody {
  overtime_grace_minutes: number
  short_hours_grace_minutes: number
}

/** Body of `POST /hr/holidays`. */
export interface HrHolidayBody {
  /** `YYYY-MM-DD`. */
  date: string
  name: string
  /** Email all staff about it (`notify_staff`, the API's default is true). */
  notify_staff?: boolean
}

/** The years `GET /hr/settings?year=` accepts. */
export const HR_SETTINGS_YEAR_MIN = 2000
export const HR_SETTINGS_YEAR_MAX = 2100

/** Query parameters of `GET /hr/attendance/me`. */
export interface MyAttendanceParams {
  date_from?: string
  date_to?: string
}

const activityActionSchema = z.object({ action: z.string(), count: z.number() })
const activityActionsResponseSchema = z.object({ items: z.array(activityActionSchema) })

export type ActivityMethod = (typeof ACTIVITY_METHODS)[number]
export type ActivityItem = z.infer<typeof activityItemSchema>
export type ActivityListResponse = z.infer<typeof activityListResponseSchema>
export type ActivityActionCount = z.infer<typeof activityActionSchema>

export const ACTIVITY_KINDS = ['all', 'changes', 'views'] as const
export type ActivityKind = (typeof ACTIVITY_KINDS)[number]

/** Query parameters accepted by `GET /activity` (all optional). */
export interface ActivityListParams {
  /** Only this user (omit for everyone). */
  user_id?: string
  /** Only users with this role, a name from `GET /roles` (omit for every role). */
  role?: string
  /** Exact action name, e.g. "update_user". */
  action?: string
  entity_type?: string
  entity_id?: string
  method?: ActivityMethod
  /** Matches the summary text or the path. */
  search?: string
  /** ISO date-time, inclusive start. */
  from?: string
  /** ISO date-time, end. */
  to?: string
  /** `changes` = adds, edits and deletes only; `views` = pages opened only; omitted = all. */
  kind?: ActivityKind
  page?: number
  /** 1–200. */
  page_size?: number
}

/**
 * What a sign-in answers. The session itself is the backend's own cookie (HttpOnly — the page can't
 * read it), so nothing here is a credential the app keeps: an `access_token` that may still be in
 * the answer is ignored and never stored.
 */
const loginResponseSchema = z.object({
  /** Set only while the session is a switched one. */
  switched_by: switchedBySchema.nullish().catch(undefined),
  access_token: z.string().nullish(),
  /** This session's CSRF token: kept in memory only (`setCsrfToken`), sent on every change. */
  csrf_token: z.string().nullish(),
  expires_at: z.string().nullish(),
  /**
   * How many minutes without activity the session lasts (the backend's own number; kept as information only). Read
   * with `readIdleTimeoutMinutes`; `unknown` so an odd value can never fail a sign-in.
   */
  idle_timeout_minutes: z.unknown().optional(),
  pin_change_required: z.unknown().optional(),
  user: authUserSchema,
})

/**
 * `GET /auth/me`: the signed-in user with their permissions — bare or under `user`. A 401 means
 * there is no session.
 */
const meResponseSchema = z.preprocess(
  (value) => {
    if (!value || typeof value !== 'object') return { user: value }
    const answer = value as Record<string, unknown>
    const wrapped = 'user' in answer
    const user = wrapped ? answer.user : answer
    // `switched_by` is read beside the user or inside it. Not named at all stays `undefined`,
    // which is not the same as `null` ("not switched"): see `restoreSession`.
    const inUser =
      user && typeof user === 'object'
        ? (user as Record<string, unknown>).switched_by
        : undefined
    const switched_by = answer.switched_by === undefined ? inUser : answer.switched_by
    return { ...(wrapped ? answer : {}), user, switched_by }
  },
  z.object({
    user: authUserSchema,
    switched_by: switchedBySchema.nullish().catch(undefined),
    expires_at: z.string().nullish(),
    idle_timeout_minutes: z.unknown().optional(),
    pin_change_required: z.unknown().optional(),
  }),
)

export const PRODUCT_STATUSES = ['ACTIVE', 'DRAFT', 'ARCHIVED', 'UNLISTED'] as const
export const PRODUCT_SORTS = [
  'created_at',
  'updated_at',
  'title',
  'price',
  'inventory',
  'synced_at',
  'total_orders',
  'total_units_sold',
] as const

/** `selling_level` of `GET /products`: best (100+ orders), medium (50–99), low (0–49) — the backend's bands. */
export const SELLING_LEVELS = ['best', 'medium', 'low'] as const
export type SellingLevel = (typeof SELLING_LEVELS)[number]

export const productStatusSchema = z.enum(PRODUCT_STATUSES)
export const productSortSchema = z.enum(PRODUCT_SORTS)

/** The store a product belongs to (what the UI shows next to products). */
const shopRefSchema = z.object({
  /** Short store key, e.g. "polymer-uk" — what the `shop=` parameter takes. */
  key: z.string().nullish(),
  name: z.string().nullish(),
  domain: z.string().nullish(),
  currency: z.string().nullish(),
})

const productListItemSchema = z.object({
  shop: shopRefSchema.nullish(),
  id: z.string(),
  shopify_id: z.number(),
  title: z.string(),
  handle: z.string(),
  status: z.string().nullable(),
  vendor: z.string().nullable(),
  product_type: z.string().nullable(),
  category_name: z.string().nullable(),
  tags: z.array(z.string()),
  image_url: z.string().nullable(),
  // Prices arrive as decimal strings (e.g. "170.00").
  price_min: z.string().nullable(),
  price_max: z.string().nullable(),
  currency: z.string().nullable(),
  variants_count: z.number(),
  total_inventory: z.number().nullable(),
  // A SKU belongs to a variant. The list's documentation names no SKU field, so the SKU column
  // reads `sku` (text) or `skus` (a list of text) leniently and shows a dash until the backend
  // sends one of them (see `productSkus`).
  sku: z.unknown().optional(),
  skus: z.unknown().optional(),
  shopify_created_at: z.string().nullable(),
  shopify_updated_at: z.string().nullable(),
  synced_at: z.string(),
  // The "Created date & by" column. Not in the list's documentation, so both are read leniently:
  // `created_at` (else `shopify_created_at`) and `created_by` as a name or a user object
  // (`full_name` / `name` / `email`) — see `productCreatedBy`. A dash until the backend sends them.
  created_at: z.unknown().optional(),
  created_by: z.unknown().optional(),
  // The "Last updated" / "Last updated by" columns: `last_updated_at` (an ISO date-time) and
  // `last_updated_by` (text such as "Packaging By Polymer: WebDataLink (app)"), read leniently.
  last_updated_at: z.unknown().optional(),
  last_updated_by: z.unknown().optional(),
  // All-time order figures (not changed by any filter or date). `null` when the signed-in user
  // has no access to orders — the Orders column and the Selling level filter are then hidden.
  total_orders: z.number().nullish().catch(null),
  total_units_sold: z.number().nullish().catch(null),
  selling_level: z.string().nullish().catch(null),
  selling_label: z.string().nullish().catch(null),
})

/** How many products sit in each selling level (the counts beside the filter's choices). */
const sellingSummarySchema = z.object({
  best: z.number().nullish(),
  medium: z.number().nullish(),
  low: z.number().nullish(),
  best_from: z.number().nullish(),
  medium_from: z.number().nullish(),
})

// How many variants-by-stock: in stock, low (at or under the threshold) and out of stock.
const stockSummarySchema = z.object({
  in_stock: z.number(),
  low_stock: z.number(),
  out_of_stock: z.number(),
  low_stock_threshold: z.number(),
  /** How many products changed in the last 7 days (not part of the stock figures). */
  changed_last_7_days: z.number().nullish(),
})

const productListResponseSchema = z.object({
  items: z.array(productListItemSchema),
  // The four figures shown above the products list.
  stock_summary: stockSummarySchema.nullish(),
  selling_summary: sellingSummarySchema.nullish().catch(null),
  page: z.number(),
  page_size: z.number(),
  total: z.number(),
  total_pages: z.number(),
  has_next: z.boolean(),
  sort: z.string(),
  order: z.string(),
})

// --- Orders (GET /orders) ------------------------------------------------------

/** `order_status` of the list: open (neither archived nor cancelled), archived, cancelled. */
export const ORDER_STATUSES = ['open', 'archived', 'cancelled'] as const
export type OrderStatusFilter = (typeof ORDER_STATUSES)[number]
/**
 * `financial_status` of the list, as in Shopify's filter. DUE: payment terms set and not paid yet.
 * UNPAID: not paid yet (pending, authorized, partially paid or expired). Several values may be
 * sent separated by commas (any of them).
 */
export const ORDER_FINANCIAL_STATUSES = [
  'AUTHORIZED',
  'DUE',
  'EXPIRED',
  'PAID',
  'PARTIALLY_PAID',
  'PARTIALLY_REFUNDED',
  'PENDING',
  'REFUNDED',
  'UNPAID',
  'VOIDED',
] as const
export const ORDER_FULFILLMENT_STATUSES = [
  'UNFULFILLED',
  'PARTIALLY_FULFILLED',
  'FULFILLED',
  'ON_HOLD',
  'SCHEDULED',
] as const
export const ORDER_SORTS = [
  'created_at',
  'updated_at',
  'total',
  'name',
  'customer',
] as const

export type OrderFinancialStatus = (typeof ORDER_FINANCIAL_STATUSES)[number]
export type OrderFinancialStatusFilter =
  OrderFinancialStatus | 'REFUNDED,PARTIALLY_REFUNDED'
export type OrderFulfillmentStatus = (typeof ORDER_FULFILLMENT_STATUSES)[number]
export type OrderSort = (typeof ORDER_SORTS)[number]

const orderListItemSchema = z.object({
  id: z.string(),
  shopify_id: z.number().nullish(),
  /** "#17516". */
  name: z.string(),
  order_number: z.number().nullish(),
  email: z.string().nullish(),
  /** All null when the order's customer isn't in the CRM (a guest checkout). */
  customer: z
    .object({
      id: z.string().nullish(),
      shopify_id: z.number().nullish(),
      full_name: z.string().nullish(),
      email: z.string().nullish(),
      phone: z.string().nullish(),
      orders_count: z.number().nullish(),
    })
    .nullish(),
  shop: shopRefSchema.nullish(),
  currency: z.string().nullish(),
  // Amounts arrive as decimal strings (e.g. "26.50").
  subtotal_price: z.string().nullish(),
  total_discounts: z.string().nullish(),
  total_shipping: z.string().nullish(),
  total_tax: z.string().nullish(),
  total_price: z.string().nullish(),
  total_refunded: z.string().nullish(),
  net_payment: z.string().nullish(),
  financial_status: z.string().nullish(),
  fulfillment_status: z.string().nullish(),
  return_status: z.string().nullish(),
  /** Shipping progress ("DELIVERED"…); null until a parcel has a status. */
  delivery_status: z.string().nullish(),
  /** "Shipping", "Pickup"… */
  delivery_method: z.string().nullish(),
  /** "London, ENG, GB". */
  destination: z.string().nullish(),
  po_number: z.union([z.string(), z.number()]).nullish(),
  /** "No label"… */
  label_status: z.string().nullish(),
  payment_gateway_names: z.array(z.string()).default([]),
  source_name: z.string().nullish(),
  /** The sales channel's name ("SparkLayer Wholesale"), as the backend words it. */
  channel: z.string().nullish(),
  tags: z.array(z.string()).default([]),
  items_count: z.number().default(0),
  line_items_preview: z.array(z.string()).default([]),
  shopify_created_at: z.string().nullish(),
  shopify_updated_at: z.string().nullish(),
  // The "Updated at" / "Updated by" columns, read leniently under the names the list answer may
  // use (a date as ISO text, a name as text or a user object): see `firstPersonName`.
  last_updated_at: z.unknown().nullish(),
  last_updated_by: z.unknown().nullish(),
  last_updated_by_name: z.unknown().nullish(),
  updated_by: z.unknown().nullish(),
  updated_by_name: z.unknown().nullish(),
  updated_at: z.unknown().nullish(),
  // The "Created by" column: a name as text or a user object, under either field name.
  created_by: z.unknown().nullish(),
  created_by_name: z.unknown().nullish(),
  cancelled_at: z.string().nullish(),
  closed_at: z.string().nullish(),
  /** Whether the order is cancelled, as the backend says it. */
  is_cancelled: z.boolean().nullish(),
  /** Why, in the backend's words ("Customer changed or cancelled order"). */
  cancel_reason_label: z.string().nullish(),
  /** "open", "archived" or "cancelled", and the backend's wording of it. */
  order_status: z.string().nullish(),
  order_status_label: z.string().nullish(),
  /** The statuses this order may be changed to, per status (read by `allowedStatuses`). */
  status_options: z.unknown().nullish(),
})

/** What a status change can alter in a list row. */
const orderStatusPatchSchema = orderListItemSchema
  .pick({
    order_status: true,
    order_status_label: true,
    financial_status: true,
    fulfillment_status: true,
    is_cancelled: true,
    cancelled_at: true,
    cancel_reason_label: true,
    status_options: true,
  })
  .partial()
export type OrderStatusPatch = z.infer<typeof orderStatusPatchSchema>

const orderListResponseSchema = z.object({
  items: z.array(orderListItemSchema),
  /** Sums over every order that matches the filters (not just this page). */
  totals: z
    .object({
      orders: z.number().nullish(),
      total_price: z.string().nullish(),
      total_refunded: z.string().nullish(),
      net_payment: z.string().nullish(),
    })
    .nullish(),
  page: z.number(),
  page_size: z.number(),
  total: z.number(),
  total_pages: z.number(),
  has_next: z.boolean(),
  sort: z.string(),
  order: z.string(),
})

const looseRecordSchema = z.record(z.string(), z.unknown())

const orderAddressSchema = z.object({
  kind: z.string().nullish(),
  first_name: z.string().nullish(),
  last_name: z.string().nullish(),
  name: z.string().nullish(),
  company: z.string().nullish(),
  address1: z.string().nullish(),
  address2: z.string().nullish(),
  city: z.string().nullish(),
  province: z.string().nullish(),
  province_code: z.string().nullish(),
  country: z.string().nullish(),
  country_code: z.string().nullish(),
  zip: z.string().nullish(),
  phone: z.string().nullish(),
})

const orderLineItemSchema = z.object({
  id: z.string(),
  shopify_id: z.number().nullish(),
  /** The CRM product / variant (UUIDs) — the product page can be opened from them. */
  product_id: z.string().nullish(),
  variant_id: z.string().nullish(),
  title: z.string().nullish(),
  variant_title: z.string().nullish(),
  sku: z.string().nullish(),
  vendor: z.string().nullish(),
  image_url: z.string().nullish(),
  quantity: z.number().nullish(),
  current_quantity: z.number().nullish(),
  fulfillable_quantity: z.number().nullish(),
  fulfillment_status: z.string().nullish(),
  price: z.string().nullish(),
  total_discount: z.string().nullish(),
  discounted_total: z.string().nullish(),
  original_total: z.string().nullish(),
  gift_card: z.boolean().nullish(),
  taxable: z.boolean().nullish(),
  requires_shipping: z.boolean().nullish(),
})

const orderTransactionSchema = z.object({
  id: z.string(),
  kind: z.string().nullish(),
  status: z.string().nullish(),
  gateway: z.string().nullish(),
  amount: z.string().nullish(),
  currency: z.string().nullish(),
  payment_method: z.string().nullish(),
  card_brand: z.string().nullish(),
  card_last4: z.string().nullish(),
  card_wallet: z.string().nullish(),
  error_code: z.string().nullish(),
  message: z.string().nullish(),
  processed_at: z.string().nullish(),
  shopify_created_at: z.string().nullish(),
})

const orderShippingLineSchema = z.object({
  title: z.string().nullish(),
  code: z.string().nullish(),
  source: z.string().nullish(),
  price: z.string().nullish(),
  discounted_price: z.string().nullish(),
})

const orderTaxLineSchema = z.object({
  title: z.string().nullish(),
  // "0.20000" in the list of tax lines, 0.2 inside a line item.
  rate: z.union([z.string(), z.number()]).nullish(),
  price: z.string().nullish(),
})

const orderDetailSchema = orderListItemSchema.extend({
  contact_email: z.string().nullish(),
  phone: z.string().nullish(),
  presentment_currency: z.string().nullish(),
  total_line_items_price: z.string().nullish(),
  total_duties: z.string().nullish(),
  total_tip: z.string().nullish(),
  total_outstanding: z.string().nullish(),
  current_total_price: z.string().nullish(),
  taxes_included: z.boolean().nullish(),
  confirmed: z.boolean().nullish(),
  test: z.boolean().nullish(),
  note: z.string().nullish(),
  note_attributes: z
    .array(z.object({ key: z.string(), value: z.string().nullish() }))
    .default([]),
  po_number: z.string().nullish(),
  cancel_reason: z.string().nullish(),
  processed_at: z.string().nullish(),
  billing_address: orderAddressSchema.nullish(),
  shipping_address: orderAddressSchema.nullish(),
  line_items: z.array(orderLineItemSchema).default([]),
  transactions: z.array(orderTransactionSchema).default([]),
  // The shapes of these are not documented: kept as they come, shown field by field.
  refunds: z.array(looseRecordSchema).default([]),
  fulfillments: z.array(looseRecordSchema).default([]),
  discounts: z.array(looseRecordSchema).default([]),
  events: z.array(looseRecordSchema).default([]),
  shipping_lines: z.array(orderShippingLineSchema).default([]),
  tax_lines: z.array(orderTaxLineSchema).default([]),
  /** Shopify's original payload — only present when asked for (`include_raw=true`). */
  raw_json: looseRecordSchema.nullish(),
})

/** `GET /orders/{ref}` answers `{ order: {…} }` (a bare order is accepted too). */
const orderDetailResponseSchema = z.preprocess(
  (value) =>
    value && typeof value === 'object' && 'order' in value
      ? (value as { order: unknown }).order
      : value,
  orderDetailSchema,
)

export type OrderListItem = z.infer<typeof orderListItemSchema>
export type OrderDetail = z.infer<typeof orderDetailSchema>

// --- Creating an order (POST /orders) -------------------------------------------------------

/** What `payment.status` can be on a new order: already paid, or still to be paid. */
export const ORDER_PAYMENT_STATUSES = ['paid', 'pending'] as const
export type OrderPaymentStatus = (typeof ORDER_PAYMENT_STATUSES)[number]

/** The buyer. Shopify finds the customer by email (or makes one). */
export interface OrderCreateCustomer {
  email?: string
  first_name?: string
  last_name?: string
  phone?: string
}

export interface OrderCreateAddress {
  first_name?: string
  last_name?: string
  company?: string
  address1: string
  address2?: string
  city: string
  zip?: string
  /** Two letters, e.g. "GB". */
  country_code: string
  phone?: string
}

/** A line for one of the store's variants (its CRM id); the price is the variant's own. */
export interface OrderCreateVariantLine {
  variant_id: string
  quantity: number
}

/** A line that is not a product of the store ("Custom printing"), priced here. */
export interface OrderCreateCustomLine {
  title: string
  /** A decimal string, e.g. "25.00". */
  price: string
  quantity: number
  taxable?: boolean
  requires_shipping?: boolean
}

export type OrderCreateLineItem = OrderCreateVariantLine | OrderCreateCustomLine

/** `POST /orders`: `shop` and at least one line are required; everything else is optional. */
export interface OrderCreateBody {
  shop: string
  customer?: OrderCreateCustomer
  shipping_address?: OrderCreateAddress
  line_items: OrderCreateLineItem[]
  discount_codes?: string[]
  shipping?: { title: string; price: string }
  note?: string
  tags?: string[]
  payment?: { status: OrderPaymentStatus; method?: string }
}

/** `PATCH /orders/{ref}`: only what changes is sent. */
export interface OrderUpdateBody {
  email?: string
  shipping_address?: OrderCreateAddress
  line_items_add?: OrderCreateVariantLine[]
  line_items_update?: { line_item_id: string; quantity: number }[]
  shipping?: { title: string; price: string }
  staff_note?: string
  /** Replaces the order's note. */
  note?: string
  // Status changes: `order_status` in lower case, the other two in capitals.
  order_status?: string
  cancel?: {
    reason: string
    refund: boolean
    restock: boolean
    notify_customer: boolean
    staff_note?: string
  }
  financial_status?: string
  payment_method?: string
  fulfillment_status?: string
  tracking?: { number?: string; company?: string; url?: string }
  notify_customer?: boolean
  hold?: { reason: string }
}

/** What the app keeps of an update answer: what to say, and whether it was applied. */
export interface OrderUpdateAnswer {
  message: string
  /** Only when the answer says so: `false` means nothing was changed. */
  applied?: boolean
  /** The backend's warnings, when it sends any. */
  warnings?: string[]
  /** The statuses of the updated order, when the answer carries it. */
  order?: OrderStatusPatch
}

/** What the app keeps of a create answer: enough to open the new order and say so. */
export interface OrderCreateResult {
  id: string | null
  order_number: number | null
  name: string | null
  /** The store key, when the answer names it. */
  shop: string | null
  message: string
}

const asRecord = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null

/**
 * Reads the update answer (`{ code, status, message, result: { applied, warnings, order, … } }`).
 * Only the order's statuses are kept, for its list row; the page reads the order again.
 */
export function readOrderUpdate(data: unknown): OrderUpdateAnswer {
  const root = asRecord(data) ?? {}
  const result = asRecord(root.result)
  const message = typeof root.message === 'string' ? root.message.trim() : ''
  const warnings = Array.isArray(result?.warnings)
    ? result.warnings.filter(
        (warning): warning is string => typeof warning === 'string' && warning !== '',
      )
    : []
  const order = orderStatusPatchSchema.safeParse(result?.order ?? root.order)
  return {
    message,
    ...(typeof result?.applied === 'boolean' ? { applied: result.applied } : {}),
    ...(warnings.length > 0 ? { warnings } : {}),
    ...(order.success ? { order: order.data } : {}),
  }
}

/**
 * Reads the create answer leniently — its shape is not documented: the order may be under
 * `order` or `result`, or the fields may sit at the top. The message is the answer's own.
 */
export function readOrderCreate(data: unknown): OrderCreateResult {
  const root = asRecord(data) ?? {}
  const order = asRecord(root.order) ?? asRecord(root.result) ?? root
  const text = (value: unknown) =>
    typeof value === 'string' && value.trim()
      ? value.trim()
      : typeof value === 'number'
        ? String(value)
        : null
  const numberRaw = order.order_number ?? order.number
  const parsedNumber =
    typeof numberRaw === 'number'
      ? numberRaw
      : typeof numberRaw === 'string' && /^\d+$/.test(numberRaw)
        ? Number(numberRaw)
        : null
  const name = text(order.name)
  const fromName = name && /^#?\d+$/.test(name) ? Number(name.replace('#', '')) : null
  const shopRecord = asRecord(order.shop)
  return {
    id: text(order.id ?? order.order_id),
    order_number: parsedNumber ?? fromName,
    name,
    shop: text(shopRecord ? shopRecord.key : order.shop) ?? text(root.shop),
    message: text(root.message) ?? text(order.message) ?? '',
  }
}
export type OrderAddress = z.infer<typeof orderAddressSchema>
export type OrderLineItem = z.infer<typeof orderLineItemSchema>
export type OrderTransaction = z.infer<typeof orderTransactionSchema>
export type OrderListResponse = z.infer<typeof orderListResponseSchema>

/**
 * Query parameters of `GET /orders/export` (all optional). The backend's description only says
 * "Export orders as a Shopify-format CSV", so these follow the list's own filters and the other
 * exports (`ids` = CRM order ids, comma-separated) — **check them in the Network tab**. The
 * answer is a CSV file, with no paging.
 */
export type OrderExportParams = Omit<
  OrderListParams,
  'sort' | 'order' | 'page' | 'page_size' | 'customer_id' | 'product_id'
> & {
  /** Order ids, comma-separated. */
  ids?: string
}

/**
 * Query parameters of `GET /orders/summary`: the list's filters, without its sorting and paging
 * (the figures cover every matching order, not one page).
 */
export type OrderSummaryParams = Omit<
  OrderListParams,
  'sort' | 'order' | 'page' | 'page_size'
>

// --- Sales channels (GET /orders/channels) --------------------------------------

const orderChannelsResponseSchema = z.object({
  channels: z.array(
    z.object({
      /** What the list's `source` filter takes ("web", "4974139"). */
      source: z.string(),
      channel: z.string().nullish(),
      orders: z.number().nullish(),
      last_order_at: z.string().nullish(),
    }),
  ),
})

export type OrderChannel = z.infer<typeof orderChannelsResponseSchema>['channels'][number]

/** Query parameters of `GET /orders/channels`: the same dates and store as the list's. */
export type OrderChannelParams = Pick<OrderListParams, 'from' | 'to' | 'shop'>

/** Query parameters accepted by `GET /orders` (all optional). */
export interface OrderListParams {
  /** Order number (#1001 or 1001), customer name, email, SKU or product title (≤ 200). */
  search?: string
  order_status?: OrderStatusFilter
  financial_status?: OrderFinancialStatusFilter
  fulfillment_status?: OrderFulfillmentStatus
  /** Orders of one customer / containing one product (UUIDs; the page has no filter for these). */
  customer_id?: string
  product_id?: string
  tag?: string
  /** Payment gateway, e.g. shopify_payments, paypal. */
  gateway?: string
  /** Sales channel: a `source` of `GET /orders/channels`; comma-separated = any of them (<= 400). */
  source?: string
  /** ISO date-times: orders created from / up to. */
  from?: string
  to?: string
  min_total?: number
  max_total?: number
  cancelled?: boolean
  sort?: OrderSort
  order?: 'asc' | 'desc'
  page?: number
  /** 1–100. */
  page_size?: number
  /** Store key or domain; omit for every store. */
  shop?: string
}

// --- Customers (GET /customers) ------------------------------------------------

export const CUSTOMER_ROLES = ['administrator', 'subscriber'] as const
export const CUSTOMER_STATES = ['ENABLED', 'DISABLED', 'INVITED', 'DECLINED'] as const
/** shopify = migrated from the store, crm = created here. */
export const CUSTOMER_SOURCES = ['shopify', 'crm'] as const
export const CUSTOMER_SORTS = [
  'created_at',
  'updated_at',
  'name',
  'email',
  'orders_count',
  'total_spent',
  'last_login',
] as const

const customerListItemSchema = z.object({
  /** The store the customer belongs to. */
  shop: shopRefSchema.nullish(),
  id: z.string(),
  // null for customers created in the CRM rather than migrated from Shopify.
  shopify_id: z.number().nullish(),
  email: z.string().nullish(),
  full_name: z.string().nullish(),
  first_name: z.string().nullish(),
  last_name: z.string().nullish(),
  phone: z.string().nullish(),
  role: z.string(),
  is_active: z.boolean(),
  shopify_state: z.string().nullish(),
  accepts_marketing: z.boolean().nullish(),
  // Whether the customer's email address is verified (the Email verified column).
  verified_email: z.boolean().nullish(),
  // The result of the CRM's own check of the email address: "pending" until it has been
  // looked at, then e.g. "valid" / "invalid". The list answer carries these instead of
  // `verified_email`.
  email_check_status: z.string().nullish(),
  email_check_score: z.number().nullish(),
  email_checked_at: z.string().nullish(),
  orders_count: z.number(),
  // A decimal string, e.g. "45.70".
  total_spent: z.string().nullish(),
  currency: z.string().nullish(),
  tags: z.array(z.string()).default([]),
  // The merchant's note about the customer. The list does not return it yet (only the
  // details do); the Note column fills in as soon as the backend adds it here.
  note: z.string().nullish(),
  city: z.string().nullish(),
  country: z.string().nullish(),
  last_order_name: z.string().nullish(),
  shopify_created_at: z.string().nullish(),
  last_login_at: z.string().nullish(),
  // Extra details the Columns menu can show. The list answer may not carry them yet (the
  // details do, for some), so each is read leniently — a value of an unexpected kind must never
  // fail the whole list — and the table shows a dash for one that is missing.
  zip: z.unknown().nullish(),
  locale: z.unknown().nullish(),
  tax_exempt: z.unknown().nullish(),
  sms_marketing_state: z.unknown().nullish(),
  whatsapp_marketing_state: z.unknown().nullish(),
  can_delete: z.unknown().nullish(),
  mergeable: z.unknown().nullish(),
  updated_at: z.unknown().nullish(),
  // The "Created date" and "Created by" columns. Not in the list's documentation, so read
  // leniently: `created_at` (else `shopify_created_at`), and who created the customer as
  // `created_by_name`, or `created_by` as a name or a user object — see `customerCreatedBy`.
  created_at: z.unknown().nullish(),
  created_by: z.unknown().nullish(),
  created_by_name: z.unknown().nullish(),
  // The "Updated at" / "Updated by" columns, read leniently under the names the list answer may
  // use (a date as ISO text, a name as text or a user object): see `firstPersonName`.
  last_updated_at: z.unknown().nullish(),
  last_updated_by: z.unknown().nullish(),
  last_updated_by_name: z.unknown().nullish(),
  updated_by: z.unknown().nullish(),
  updated_by_name: z.unknown().nullish(),
})

const customerListResponseSchema = z.object({
  items: z.array(customerListItemSchema),
  /** Counts over every customer matching the list (not just this page), for the cards above it. */
  totals: z
    .object({
      customers: z.number().nullish(),
      with_orders: z.number().nullish(),
      without_orders: z.number().nullish(),
      email_subscribers: z.number().nullish(),
      verified_email: z.number().nullish(),
      email_checked_valid: z.number().nullish(),
    })
    .nullish(),
  page: z.number(),
  page_size: z.number(),
  total: z.number(),
  total_pages: z.number(),
  has_next: z.boolean(),
  sort: z.string(),
  order: z.string(),
})

export type CustomerRole = (typeof CUSTOMER_ROLES)[number]
export type CustomerState = (typeof CUSTOMER_STATES)[number]
export type CustomerSource = (typeof CUSTOMER_SOURCES)[number]
export type CustomerSort = (typeof CUSTOMER_SORTS)[number]
export type CustomerListItem = z.infer<typeof customerListItemSchema>
export type CustomerListResponse = z.infer<typeof customerListResponseSchema>

/** Query parameters accepted by `GET /customers` (all optional). */
export interface CustomerListParams {
  /** Matches name, email, phone, tags or company (≤ 200 characters). */
  search?: string
  /**
   * The API's default is 'subscriber', so every row needs 'all' to be included — a
   * list that leaves this out silently hides administrators.
   */
  role?: CustomerRole | 'all'
  /** In the API, but the page deliberately has no Source filter. */
  source?: CustomerSource
  state?: CustomerState
  /** Store key or domain; omit for every store. */
  shop?: string
  accepts_marketing?: boolean
  has_orders?: boolean
  tag?: string
  country?: string
  min_spent?: number
  max_spent?: number
  sort?: CustomerSort
  order?: 'asc' | 'desc'
  page?: number
  page_size?: number
}

/**
 * Query parameters of `GET /customer/export` (all optional): the list's own filters, plus
 * `ids` for particular customers. The answer is a CSV file, with no paging.
 */
export interface CustomerExportParams extends Omit<
  CustomerListParams,
  'source' | 'sort' | 'order' | 'page' | 'page_size'
> {
  /** Customer ids, comma-separated. */
  ids?: string
}

// --- Customer details (GET /customers/{ref}) ---------------------------------
// Optional-ish fields use `.nullish()` so one missing value in the backend's
// payload can't take the whole page down.

const customerAddressSchema = z.object({
  id: z.string(),
  shopify_id: z.number().nullish(),
  is_default: z.boolean().nullish(),
  position: z.number().nullish(),
  first_name: z.string().nullish(),
  last_name: z.string().nullish(),
  name: z.string().nullish(),
  company: z.string().nullish(),
  address1: z.string().nullish(),
  address2: z.string().nullish(),
  city: z.string().nullish(),
  province: z.string().nullish(),
  province_code: z.string().nullish(),
  country: z.string().nullish(),
  country_code: z.string().nullish(),
  zip: z.string().nullish(),
  phone: z.string().nullish(),
  time_zone: z.string().nullish(),
})

/**
 * `order_summary` of `GET /customers/{id}`: what the customer ordered. The `orders_in_shopify` count
 * is every order the store has for them; the rest is worked out from the `orders_in_crm` orders
 * that are synced here (`complete` says whether those are all of them). Amounts are decimal strings.
 */
const customerOrderSummarySchema = z.object({
  orders_in_shopify: z.number().nullish(),
  orders_in_crm: z.number().nullish(),
  complete: z.boolean().nullish(),
  completed: z.number().nullish(),
  open: z.number().nullish(),
  cancelled: z.number().nullish(),
  fulfilled: z.number().nullish(),
  unfulfilled: z.number().nullish(),
  paid: z.number().nullish(),
  payment_pending: z.number().nullish(),
  refunded: z.number().nullish(),
  items_ordered: z.number().nullish(),
  total_value: z.string().nullish(),
  total_refunded: z.string().nullish(),
  outstanding: z.string().nullish(),
  average_order_value: z.string().nullish(),
  total_spent_shopify: z.string().nullish(),
  currency: z.string().nullish(),
  first_order_at: z.string().nullish(),
  first_order_name: z.string().nullish(),
  last_order_at: z.string().nullish(),
  last_order_name: z.string().nullish(),
})

/** One of the latest orders in `orders` of `GET /customers/{id}` (the first ten). */
const customerRecentOrderSchema = z.object({
  id: z.string(),
  name: z.string(),
  order_number: z.number().nullish(),
  created_at: z.string().nullish(),
  items_count: z.number().nullish(),
  lines_count: z.number().nullish(),
  financial_status: z.string().nullish(),
  fulfillment_status: z.string().nullish(),
  cancelled: z.boolean().nullish(),
  total_price: z.string().nullish(),
  currency: z.string().nullish(),
})

const customerDetailSchema = z.object({
  shop: shopRefSchema.nullish(),
  id: z.string(),
  shopify_id: z.number().nullish(),
  shopify_gid: z.string().nullish(),
  email: z.string().nullish(),
  full_name: z.string().nullish(),
  first_name: z.string().nullish(),
  last_name: z.string().nullish(),
  phone: z.string().nullish(),
  role: z.string(),
  is_active: z.boolean(),
  shopify_state: z.string().nullish(),
  verified_email: z.boolean().nullish(),
  accepts_marketing: z.boolean().nullish(),
  email_marketing_state: z.string().nullish(),
  email_marketing_opt_in_level: z.string().nullish(),
  email_marketing_updated_at: z.string().nullish(),
  sms_marketing_state: z.string().nullish(),
  sms_marketing_opt_in_level: z.string().nullish(),
  sms_marketing_updated_at: z.string().nullish(),
  tax_exempt: z.boolean().nullish(),
  tax_exemptions: z.array(z.string()).default([]),
  tax_id: z.string().nullish(),
  tags: z.array(z.string()).default([]),
  note: z.string().nullish(),
  locale: z.string().nullish(),
  orders_count: z.number(),
  total_spent: z.string().nullish(),
  currency: z.string().nullish(),
  last_order_name: z.string().nullish(),
  rfm_group: z.string().nullish(),
  predicted_spend_tier: z.string().nullish(),
  data_sale_opt_out: z.boolean().nullish(),
  image_url: z.string().nullish(),
  shopify_created_at: z.string().nullish(),
  shopify_updated_at: z.string().nullish(),
  shopify_synced_at: z.string().nullish(),
  email_verified_at: z.string().nullish(),
  last_login_at: z.string().nullish(),
  created_at: z.string().nullish(),
  updated_at: z.string().nullish(),
  addresses: z.array(customerAddressSchema).default([]),
  /** What the customer ordered, and their latest orders (both may be missing on older answers). */
  order_summary: customerOrderSummarySchema.nullish(),
  orders: z.array(customerRecentOrderSchema).nullish(),
  orders_has_more: z.boolean().nullish(),
  metafields: z
    .array(
      z.object({
        namespace: z.string(),
        key: z.string(),
        value: z.string().nullish(),
        type: z.string().nullish(),
      }),
    )
    .default([]),
  /** The untouched Shopify payload — only present when requested. */
  raw_json: z.record(z.string(), z.unknown()).nullish(),
})

const customerDetailResponseSchema = z.object({ customer: customerDetailSchema })

/** What deleting a customer answers (the spec doesn't say; only a message is used, if there is one). */
const customerDeleteAnswerSchema = z.object({ message: z.string().nullish() })

/**
 * `PUT /customers/{customer_ref}?shop=` — changes a customer (`customer_ref` is the CRM id, the
 * Shopify id or the email). Only the fields sent are looked at, and only the ones that really
 * differ reach Shopify; **`tags` is the FULL list** (what the customer should carry afterwards,
 * not a change). The customer is then read back from Shopify.
 */
export interface CustomerUpdateBody {
  tags?: string[]
}

/**
 * What the update answers. The spec doesn't show it, so it is read leniently: a `message` and,
 * when the answer carries the customer read back (bare or under `customer` / `result`), that
 * customer.
 */
const customerUpdateAnswerSchema = z
  .object({
    message: z.string().nullish(),
    customer: z.unknown().nullish(),
    result: z.unknown().nullish(),
  })
  .loose()

/**
 * `PUT /customers/{customer_ref}/password?shop=` — sets or resets the customer's website login
 * password (classic customer accounts). Shopify hashes and stores it; the CRM never saves it.
 * The backend checks every rule (strength, the two matching, once per customer per minute).
 */
export interface CustomerPasswordBody {
  password: string
  password_confirmation: string
}

/**
 * What setting a password answers:
 * `{ code, status, message, result: { customer_id, email, account_state, message } }`.
 * Read leniently — only the messages and the account state are shown.
 */
const customerPasswordAnswerSchema = z
  .object({
    message: z.string().nullish(),
    result: z
      .object({
        customer_id: z.string().nullish(),
        email: z.string().nullish(),
        account_state: z.string().nullish(),
        message: z.string().nullish(),
      })
      .loose()
      .nullish(),
  })
  .loose()

/** The backend's answer to a password change, as shown on screen. */
export interface CustomerPasswordResult {
  /** The answer's own `message` ("Website password set"). */
  message: string
  /** `result.message` ("Password set. … can now log in on the website with it."). */
  detail: string
  /** `result.account_state` (e.g. `ENABLED`), null when not sent. */
  accountState: string | null
  email: string | null
}

/** The address of a new customer (`POST /customers` → `address`); every part is optional. */
export interface CustomerCreateAddress {
  address1?: string
  address2?: string
  city?: string
  company?: string
  /** Two letters, e.g. `GB`. */
  country_code?: string
  phone?: string
  /** e.g. `ENG`. */
  province_code?: string
  zip?: string
}

/**
 * `POST /customers` — makes a customer in Shopify and the CRM. `shop` (the store key) is the only
 * required field besides an email; everything else is sent only when it was filled in.
 */
export interface CustomerCreateBody {
  shop: string
  email: string
  first_name?: string
  last_name?: string
  accepts_email_marketing?: boolean
  tax_exempt?: boolean
  address?: CustomerCreateAddress
  tags?: string[]
  metafields?: { namespace: string; key: string; value: string }[]
}

/**
 * What the create answers: `{ code, status, message, result: { customer, changed, warnings } }`.
 * Read leniently — only the id and the names are needed to open the new customer.
 */
const customerCreateAnswerSchema = z
  .object({
    message: z.string().nullish(),
    result: z
      .object({
        customer: z.unknown().nullish(),
        changed: z.array(z.string()).nullish(),
        warnings: z.array(z.string()).nullish(),
      })
      .loose()
      .nullish(),
    customer: z.unknown().nullish(),
  })
  .loose()

const customerCreatedSchema = z
  .object({
    id: z.string(),
    email: z.string().nullish(),
    full_name: z.string().nullish(),
    first_name: z.string().nullish(),
    last_name: z.string().nullish(),
  })
  .loose()

/** What a created customer comes back as. */
export interface CustomerCreateResult {
  message: string
  /** The CRM id of the new customer; null if the answer didn't carry one. */
  id: string | null
  email: string | null
  /** The customer's name as the CRM has it (empty when it has none). */
  name: string
  /** What the store changed or left out, in its own words. */
  warnings: string[]
}

export type CustomerDetail = z.infer<typeof customerDetailSchema>
export type CustomerAddress = z.infer<typeof customerAddressSchema>
export type CustomerOrderSummary = z.infer<typeof customerOrderSummarySchema>
export type CustomerRecentOrder = z.infer<typeof customerRecentOrderSchema>

// --- Product details (GET /products/{ref}) --------------------------------
// Optional-ish fields use `.nullish()` so one missing value in the backend's
// payload can't take the whole page down.

const priceRangeSchema = z.object({
  min: z.string().nullish(),
  max: z.string().nullish(),
  currency: z.string().nullish(),
})

const inventoryLevelSchema = z.object({
  location_shopify_id: z.number(),
  location_name: z.string().nullish(),
  available: z.number().nullish(),
  on_hand: z.number().nullish(),
  committed: z.number().nullish(),
  incoming: z.number().nullish(),
  shopify_updated_at: z.string().nullish(),
})

const metafieldSchema = z.object({
  namespace: z.string(),
  key: z.string(),
  value: z.string().nullish(),
  type: z.string().nullish(),
})

const productVariantSchema = z.object({
  id: z.string(),
  shopify_id: z.number(),
  title: z.string().nullish(),
  display_name: z.string().nullish(),
  sku: z.string().nullish(),
  barcode: z.string().nullish(),
  position: z.number().nullish(),
  price: z.string(),
  compare_at_price: z.string().nullish(),
  cost: z.string().nullish(),
  currency: z.string().nullish(),
  taxable: z.boolean().nullish(),
  weight: z.string().nullish(),
  weight_unit: z.string().nullish(),
  requires_shipping: z.boolean().nullish(),
  // The packed size (null when none is set), the country it comes from and its customs code.
  packed_dimensions: z
    .object({
      length: z.union([z.number(), z.string()]).nullish(),
      width: z.union([z.number(), z.string()]).nullish(),
      height: z.union([z.number(), z.string()]).nullish(),
      unit: z.string().nullish(),
    })
    .nullish(),
  country_code_of_origin: z.string().nullish(),
  harmonized_system_code: z.string().nullish(),
  inventory_policy: z.string().nullish(),
  inventory_management: z.string().nullish(),
  inventory_quantity: z.number().nullish(),
  available_for_sale: z.boolean().nullish(),
  image_url: z.string().nullish(),
  selected_options: z.array(z.object({ name: z.string(), value: z.string() })).nullish(),
  inventory_levels: z.array(inventoryLevelSchema).default([]),
  metafields: z.array(metafieldSchema).default([]),
})

const productImageSchema = z.object({
  id: z.string(),
  url: z.string(),
  alt_text: z.string().nullish(),
  width: z.number().nullish(),
  height: z.number().nullish(),
  position: z.number().nullish(),
  media_type: z.string().nullish(),
  // e.g. "image/jpeg" — the lightbox shows it as the file type.
  mime_type: z.string().nullish(),
})

const productDetailSchema = z.object({
  shop: shopRefSchema.nullish(),
  id: z.string(),
  shopify_id: z.number(),
  title: z.string(),
  handle: z.string(),
  description_html: z.string().nullish(),
  status: z.string().nullish(),
  vendor: z.string().nullish(),
  product_type: z.string().nullish(),
  category: z
    .object({
      id: z.string().nullish(),
      name: z.string().nullish(),
      full_path: z.string().nullish(),
    })
    .nullish(),
  tags: z.array(z.string()).default([]),
  template_suffix: z.string().nullish(),
  has_only_default_variant: z.boolean().nullish(),
  has_out_of_stock_variants: z.boolean().nullish(),
  total_inventory: z.number().nullish(),
  tracks_inventory: z.boolean().nullish(),
  requires_selling_plan: z.boolean().nullish(),
  gift_card: z.boolean().nullish(),
  seo: z
    .object({ title: z.string().nullish(), description: z.string().nullish() })
    .nullish(),
  online_store_url: z.string().nullish(),
  online_store_preview_url: z.string().nullish(),
  currency: z.string().nullish(),
  price_range: priceRangeSchema.nullish(),
  compare_at_price_range: priceRangeSchema.nullish(),
  featured_image_url: z.string().nullish(),
  variants_count: z.number().nullish(),
  media_count: z.number().nullish(),
  published_at: z.string().nullish(),
  shopify_created_at: z.string().nullish(),
  shopify_updated_at: z.string().nullish(),
  synced_at: z.string(),
  // The header's "Created" / "Created by" / "Last updated" / "Last updated by", read leniently
  // like the list's (see `productCreatedAt`, `productLastUpdatedAt`); a header shows nothing for
  // one the backend doesn't send.
  created_at: z.unknown().optional(),
  created_by: z.unknown().optional(),
  last_updated_at: z.unknown().optional(),
  last_updated_by: z.unknown().optional(),
  options: z
    .array(
      z.object({ name: z.string(), position: z.number(), values: z.array(z.string()) }),
    )
    .default([]),
  images: z.array(productImageSchema).default([]),
  variants: z.array(productVariantSchema).default([]),
  collections: z
    .array(
      z.object({
        id: z.string(),
        shopify_id: z.number(),
        title: z.string(),
        handle: z.string(),
        collection_type: z.string().nullish(),
      }),
    )
    .default([]),
  metafields: z.array(metafieldSchema).default([]),
  /** The untouched Shopify payload — only present when requested. */
  raw_json: z.record(z.string(), z.unknown()).nullish(),
})

const productDetailResponseSchema = z.object({ product: productDetailSchema })

// --- Product edits (PUT /products/{id}, POST …/push, GET …/sync) ---------------
// An edit is saved in the CRM at once and pushed to the product's store right
// after the response; these describe the answer and the push's progress.

/** The answer to an edit (or a retried push). */
const productWriteResultSchema = z.object({
  product_id: z.string(),
  /** How the push to the store is going, e.g. "pending". */
  sync_status: z.string(),
  push_id: z.string().nullish(),
  /** What the backend recorded as changed. */
  changes: z.record(z.string(), z.unknown()).nullish(),
  message: z.string().default(''),
})

/**
 * What an edit, a retried push or a delete answers with: the fields above
 * inside the backend's usual envelope — `{ code, status, message, result: {…} }`
 * — or, accepted as well, the fields on their own. The envelope's `result` is
 * the one that counts (its `message` says what happened to the product).
 */
const productWriteResponseSchema = z.union([
  productWriteResultSchema,
  z.object({ result: productWriteResultSchema }).transform((body) => body.result),
])

/** The body of `POST /products/{id}/custom-fields`: `variant_id` left out = on the product itself. */
export interface CustomFieldBody {
  variant_id?: string
  /** 2–60 characters. */
  name: string
  /** Up to 5,000 characters. */
  value: string
}

export const CUSTOM_FIELD_NAME = { min: 2, max: 60 } as const
export const CUSTOM_FIELD_VALUE_MAX = 5000

/** What adding a custom field answered. */
export interface CustomFieldAnswer {
  message: string
  namespace: string
  key: string
  type: string
  /** The field was also set up in Shopify (it did not exist there before). */
  newField: boolean
  /** The write result, like an edit's. */
  write: ProductWriteResult
  /** The updated product, when the answer carries it. */
  product: ProductDetail | null
}

const rawObject = (value: unknown): Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
const wordOf = (value: unknown): string => (typeof value === 'string' ? value : '')

/** Reads the answer leniently: the fields may sit at the top or inside `result`. */
export function readCustomFieldAnswer(id: string, data: unknown): CustomFieldAnswer {
  const top = rawObject(data)
  const inner = rawObject(top.result)
  const pick = (name: string) => inner[name] ?? top[name]
  const message = wordOf(top.message) || wordOf(inner.message)
  const product = productDetailSchema.safeParse(pick('product'))
  return {
    message,
    namespace: wordOf(pick('namespace')),
    key: wordOf(pick('key')),
    type: wordOf(pick('type')),
    newField: pick('new_field') === true,
    write: {
      product_id: wordOf(pick('product_id')) || id,
      sync_status: wordOf(pick('sync_status')) || 'pending',
      push_id: wordOf(pick('push_id')) || null,
      changes: null,
      message,
    },
    product: product.success ? product.data : null,
  }
}

/** What saving the images' order answered (`PUT /products/{id}/media/order`). */
export interface MediaOrderAnswer {
  /** The usual write result, when the answer is one. */
  write: ProductWriteResult | null
  message: string
}

// --- Creating a product (POST /products) ---------------------------------------

/** One variant of a new product. `price` is the only required field. */
export interface ProductCreateVariantInput {
  /** One value per option, in option order — leave out for a product without options. */
  option_values?: string[]
  price: string
  compare_at_price?: string
  sku?: string
  barcode?: string
  taxable?: boolean
  tax_code?: string
  inventory_policy?: InventoryPolicy
  /** Track stock in Shopify. */
  tracked?: boolean
  requires_shipping?: boolean
  cost?: string
  weight?: string
  weight_unit?: WeightUnit
  /** The packed size: all three above 0. */
  packed_dimensions?: PackedDimensionsInput
  /** Two letters, e.g. "GB". */
  country_code_of_origin?: string
  /** 6 to 13 digits, e.g. "392310". */
  harmonized_system_code?: string
  /** Opening stock per Shopify location. */
  stock?: ProductVariantStock[]
  /** Must also be listed in `media`; shown for this variant (max 2000 characters). */
  image_url?: string
}

/** Body of `POST /products`: a store, a title and at least one variant with a price are required. */
export interface ProductCreateBody {
  /** Store key, e.g. "polymer-uk". */
  shop: string
  title: string
  description_html?: string
  vendor?: string
  product_type?: string
  /** New products start as DRAFT unless this says otherwise. */
  status?: ProductEditStatus
  /** Blank = Shopify makes one from the title. */
  handle?: string
  tags?: string[]
  seo?: { title?: string; description?: string }
  template_suffix?: string
  /** The category, by name (e.g. "Food Container Covers"). */
  category?: string
  /** gid://shopify/TaxonomyCategory/… */
  category_gid?: string
  gift_card?: boolean
  /** Up to 3 (Size, Colour…). */
  options?: { name: string; values: string[] }[]
  /** 1–100. */
  variants: ProductCreateVariantInput[]
  /** Public https URLs, the first is featured (up to 50). */
  media?: ProductMediaInput[]
  /** CRM collection ids (manual collections only). */
  collections?: string[]
  metafields?: { namespace: string; key: string; type: string; value: string }[]
}

/** What creating a product answers with (the product is already in the CRM). */
const productCreateResultSchema = z.object({
  product_id: z.string(),
  shopify_id: z.number().nullish(),
  shopify_gid: z.string().nullish(),
  handle: z.string().default(''),
  title: z.string().default(''),
  status: z.string().default(''),
  shop: z.string().nullish(),
  variants: z.number().default(0),
  media: z.number().default(0),
  message: z.string().default(''),
})

/**
 * What `POST /products` really answers is `{ code: 201, status: "Created", message,
 * product: { product_id, shopify_id, … } }` — the fields sit under `product`. The
 * other wrappers this API uses (`result`) and the bare fields are accepted too, so
 * a product that was created is never reported as a failure over a key name.
 */
const productCreateResponseSchema = z.union([
  productCreateResultSchema,
  z.object({ product: productCreateResultSchema }).transform((body) => body.product),
  z.object({ result: productCreateResultSchema }).transform((body) => body.result),
])

export type ProductCreateResult = z.infer<typeof productCreateResultSchema>

/** A Shopify location a store keeps stock at (named by the stock list). */
const stockLocationSchema = z.object({
  id: z.number(),
  name: z.string().nullish(),
  variants: z.number().default(0),
})

const stockLocationsResponseSchema = z.object({
  locations: z.array(stockLocationSchema).default([]),
})

export type StockLocation = z.infer<typeof stockLocationSchema>

// --- Inventory ---------------------------------------------------------------
// The six inventory APIs (list, one variant, set, adjust, history, one change's status).

/** The quantities Shopify keeps, with the labels of its inventory screen. */
export const STOCK_QUANTITY_NAMES = [
  'available',
  'on_hand',
  'committed',
  'incoming',
  'reserved',
  'safety_stock',
  'damaged',
  'quality_control',
  'unavailable',
] as const
export type StockQuantityName = (typeof STOCK_QUANTITY_NAMES)[number]

/**
 * The names of the quantities that can be set or adjusted (committed and incoming come from Shopify;
 * unavailable is worked out). Which of them a person may pick, and what each is called, comes from
 * the backend (`quantities` of the stock list); this type only names the API's own keys.
 */
export type EditableStockQuantity = Exclude<
  StockQuantityName,
  'committed' | 'incoming' | 'unavailable'
>

/** Why stock changed — one of the values the backend lists (`reasons` of the stock list). */
export type StockReason = string

export const INVENTORY_SORTS = [
  'title',
  'sku',
  'available',
  'on_hand',
  'committed',
  'incoming',
  'unavailable',
  'updated',
] as const
export type InventorySort = (typeof INVENTORY_SORTS)[number]

/** The stock filter chips: in stock, low (below `low_threshold`) or out. */
export type InventoryStatus = 'in_stock' | 'low' | 'out'

// A quantity may arrive as a number or as text ("12"); nothing else is accepted.
const stockNumber = z.coerce.number().nullish()

const stockQuantitiesSchema = z.object({
  available: stockNumber,
  on_hand: stockNumber,
  committed: stockNumber,
  incoming: stockNumber,
  reserved: stockNumber,
  safety_stock: stockNumber,
  damaged: stockNumber,
  quality_control: stockNumber,
  unavailable: stockNumber,
})

export type StockQuantities = z.infer<typeof stockQuantitiesSchema>

/** A location id is a Shopify number; the API may send it as text. */
const locationIdSchema = z.union([z.number(), z.string()]).transform(Number)

/**
 * One variant's stock at one location. The location's id is `location_id` — or, as a product's
 * inventory levels name it, `location_shopify_id`: either is read, and the line carries it as
 * `location_id`.
 */
const stockLineSchema = stockQuantitiesSchema
  .extend({
    location_id: locationIdSchema.nullish(),
    location_shopify_id: locationIdSchema.nullish(),
    location_name: z.string().nullish(),
    updated_at: z.string().nullish(),
  })
  .transform((line) => ({
    ...line,
    location_id: line.location_id ?? line.location_shopify_id ?? 0,
  }))

export type StockLine = z.infer<typeof stockLineSchema>

const inventoryItemBase = z.object({
  /** The variant's id (`variant_id`, or `id` when the answer calls it that). */
  variant_id: z.string().nullish(),
  id: z.string().nullish(),
  product_id: z.string().nullish(),
  /**
   * The product's Shopify id, for the link to its Shopify admin page. Read leniently (a number or
   * digits as text, under either name): the stock answer's own name for it is a guess to check in
   * the Network tab.
   */
  /** The store, when the list answer names it on each row (else the chosen store is used). */
  shop: shopRefSchema.nullish(),
  product_shopify_id: z.union([z.number(), z.string()]).nullish(),
  shopify_product_id: z.union([z.number(), z.string()]).nullish(),
  title: z.string().nullish(),
  product_title: z.string().nullish(),
  variant_title: z.string().nullish(),
  sku: z.string().nullish(),
  barcode: z.string().nullish(),
  /** The product's status (ACTIVE, DRAFT, ARCHIVED). */
  status: z.string().nullish(),
  /** False: Shopify does not track this variant's stock (no editing). */
  tracked: z.boolean().nullish(),
  image_url: z.string().nullish(),
  totals: stockQuantitiesSchema.nullish(),
  locations: z.array(stockLineSchema).nullish(),
  /** When the variant's stock last changed, when the list answer carries it on the row itself. */
  updated_at: z.string().nullish(),
})

/** Fills in what an answer may leave out, so the rest of the app can rely on it. */
function normalizeInventoryItem<T extends z.infer<typeof inventoryItemBase>>(item: T) {
  return {
    ...item,
    variant_id: item.variant_id ?? item.id ?? '',
    title: item.title ?? item.product_title ?? '',
    totals: item.totals ?? ({} as z.infer<typeof stockQuantitiesSchema>),
    locations: item.locations ?? [],
  }
}

const inventoryItemSchema = inventoryItemBase.transform(normalizeInventoryItem)

export type InventoryItem = z.infer<typeof inventoryItemSchema>

const inventoryTotalsSchema = z.object({
  variants: stockNumber,
  available: stockNumber,
  on_hand: stockNumber,
  committed: stockNumber,
  incoming: stockNumber,
  unavailable: stockNumber,
  in_stock: stockNumber,
  low_stock: stockNumber,
  out_of_stock: stockNumber,
})

export type InventoryTotals = z.infer<typeof inventoryTotalsSchema>

/**
 * What the stock list says can be edited, as the backend sends it (a bare name, or `{ name, label,
 * editable }`): the quantities the Edit stock window offers.
 */
const stockQuantityOptionSchema = z.union([
  z.string().transform((name) => ({ name, label: '', editable: true })),
  z
    .object({
      name: z.string(),
      label: z.string().nullish(),
      editable: z.boolean().nullish(),
    })
    .transform((option) => ({
      name: option.name,
      label: option.label?.trim() ?? '',
      editable: option.editable ?? true,
    })),
])

/** The reasons for a stock change the backend accepts (a bare value, or `{ value, label }`). */
const stockReasonOptionSchema = z.union([
  z.string().transform((value) => ({ value, label: '' })),
  z
    .object({ value: z.string(), label: z.string().nullish() })
    .transform((option) => ({ value: option.value, label: option.label?.trim() ?? '' })),
])

/**
 * `GET /inventory/reasons` — everything the stock-change box offers, as the backend sends it:
 * `reasons` (each with a `direction` — `increase`, `decrease` or `either` — and the `suggested_mode`),
 * `quantities` (which are `editable` and which the "Set to" call can take, `set_supported`) and the two
 * `modes` (`set`, `adjust`, each with its label and help). Nothing here is written in the app.
 */
const stockChangeOptionsSchema = z.object({
  reasons: z
    .array(
      z.object({
        value: z.string(),
        label: z.string().nullish(),
        description: z.string().nullish(),
        direction: z.string().nullish(),
        suggested_mode: z.string().nullish(),
        is_default: z.boolean().nullish(),
      }),
    )
    .catch([]),
  quantities: z
    .array(
      z.object({
        name: z.string(),
        label: z.string().nullish(),
        editable: z.boolean().nullish(),
        set_supported: z.boolean().nullish(),
        description: z.string().nullish(),
      }),
    )
    .catch([]),
  modes: z
    .array(
      z.object({
        value: z.string(),
        label: z.string().nullish(),
        help: z.string().nullish(),
      }),
    )
    .catch([]),
})

export type StockChangeOptions = z.infer<typeof stockChangeOptionsSchema>

export type StockQuantityOption = z.infer<typeof stockQuantityOptionSchema>
export type StockReasonOption = z.infer<typeof stockReasonOptionSchema>

const inventoryListResponseSchema = z.object({
  items: z.array(inventoryItemSchema).default([]),
  totals: inventoryTotalsSchema.default({}),
  locations: z.array(stockLocationSchema).default([]),
  /** The quantities the Edit stock window offers (the backend decides which and how they are called). */
  quantities: z.array(stockQuantityOptionSchema).catch([]),
  /** The reasons for a stock change (the backend decides which; the first is the default). */
  reasons: z.array(stockReasonOptionSchema).catch([]),
  page: z.number().default(1),
  page_size: z.number().default(25),
  total: z.number().default(0),
  total_pages: z.number().default(1),
  has_next: z.boolean().default(false),
})

export type InventoryListResponse = z.infer<typeof inventoryListResponseSchema>

export interface InventoryListParams {
  /** Store key or domain; omit for every store (the top bar's store dropdown). */
  shop?: string
  search?: string
  /** A Shopify location id: the totals then count that location only. */
  location?: string | number
  status?: InventoryStatus
  /** What counts as "low" (the API's default is 10). */
  low_threshold?: number
  product_status?: 'ACTIVE' | 'DRAFT' | 'ARCHIVED'
  vendor?: string
  product_type?: string
  collection_id?: string
  tracked?: boolean
  sort?: InventorySort
  order?: 'asc' | 'desc'
  page?: number
  /** At most 100. */
  page_size?: number
}

/** `GET /inventory/{variant_ref}`: a variant with its stock at every location. */
const inventoryVariantSchema = inventoryItemBase
  .extend({
    price: z.string().nullish(),
    currency: z.string().nullish(),
    /** DENY = stop selling at 0, CONTINUE = keep selling. */
    inventory_policy: z.string().nullish(),
    shop: shopRefSchema.nullish(),
  })
  .transform(normalizeInventoryItem)

export type InventoryVariant = z.infer<typeof inventoryVariantSchema>

const inventoryVariantResponseSchema = z.object({ variant: inventoryVariantSchema })

/** The state of one stock change on its way to Shopify. */
const stockAdjustmentSchema = z
  .object({
    id: z.union([z.string(), z.number()]).transform(String),
    /** `pending`, `synced` or `error`. */
    status: z.string().default('pending'),
    error: z.string().nullish(),
    variant_id: z.string().nullish(),
    location_id: locationIdSchema.nullish(),
    location_name: z.string().nullish(),
    quantity_name: z.string().nullish(),
    mode: z.string().nullish(),
    quantity_before: z.number().nullish(),
    quantity_after: z.number().nullish(),
    delta: z.number().nullish(),
    reason: z.string().nullish(),
    note: z.string().nullish(),
    created_at: z.string().nullish(),
    synced_at: z.string().nullish(),
  })
  .passthrough()

export type StockAdjustment = z.infer<typeof stockAdjustmentSchema>

const stockWriteResultSchema = z.object({
  adjustments: z.array(stockAdjustmentSchema).default([]),
})

/** The write answers carry `result.adjustments[]` (a bare `adjustments` is read too). */
const stockWriteResponseSchema = z.union([
  z
    .object({ result: stockWriteResultSchema })
    .passthrough()
    .transform((body) => body.result),
  stockWriteResultSchema,
])

export type StockWriteResult = z.infer<typeof stockWriteResultSchema> & {
  message?: string
}

const stockAdjustmentResponseSchema = z.union([
  z.object({ adjustment: stockAdjustmentSchema }).transform((body) => body.adjustment),
  stockAdjustmentSchema,
])

/** "Set to": new numbers for one or more quantities at one location (each 0 or more). */
export interface StockSetBody {
  location_id: number
  quantities: Partial<Record<EditableStockQuantity, number>>
  reason?: StockReason
  /** At most 500 characters. */
  note?: string
}

/** "Adjust by": add (positive) or remove (negative) an amount of one quantity. */
export interface StockAdjustBody {
  location_id: number
  name: EditableStockQuantity
  /** Not 0, between -100000 and 100000, and never below 0 in the end. */
  delta: number
  reason?: StockReason
  note?: string
}

const stockHistoryItemSchema = z.object({
  id: z.union([z.string(), z.number()]).transform(String),
  created_at: z.string().nullish(),
  /** Who did it: a name, or an object with a name / email. */
  user: z
    .union([
      z.string(),
      z.object({ name: z.string().nullish(), email: z.string().nullish() }),
    ])
    .nullish(),
  variant_id: z.string().nullish(),
  title: z.string().nullish(),
  variant_title: z.string().nullish(),
  sku: z.string().nullish(),
  location_id: locationIdSchema.nullish(),
  location_name: z.string().nullish(),
  quantity_name: z.string().nullish(),
  /** `set` or `adjust`. */
  mode: z.string().nullish(),
  quantity_before: z.number().nullish(),
  quantity_after: z.number().nullish(),
  delta: z.number().nullish(),
  reason: z.string().nullish(),
  note: z.string().nullish(),
  /** `pending`, `synced` or `error`. */
  status: z.string().nullish(),
  error: z.string().nullish(),
  synced_at: z.string().nullish(),
})

export type StockHistoryItem = z.infer<typeof stockHistoryItemSchema>

const stockHistoryResponseSchema = z.object({
  items: z.array(stockHistoryItemSchema).default([]),
  page: z.number().default(1),
  page_size: z.number().default(50),
  total: z.number().default(0),
  total_pages: z.number().default(1),
  has_next: z.boolean().default(false),
})

export type StockHistoryResponse = z.infer<typeof stockHistoryResponseSchema>

export interface StockHistoryParams {
  variant_id?: string
  location?: string | number
  status?: 'pending' | 'synced' | 'error'
  page?: number
  /** At most 200. */
  page_size?: number
}

/** One run of a sync (what `GET /sync/status` lists, newest first). */
const syncRunSchema = z.object({
  id: z.string(),
  entity: z.string().default(''),
  mode: z.string().default(''),
  /** Free text, e.g. "running", "completed", "failed". */
  status: z.string(),
  started_at: z.string(),
  finished_at: z.string().nullish(),
  /** Processed so far. */
  records_read: z.number().default(0),
  /** Saved so far. */
  records_written: z.number().default(0),
  error: z.string().nullish(),
})

/** The runs arrive as a bare list, or inside an envelope's `items`. */
const syncRunListSchema = z.union([
  z.array(syncRunSchema),
  z.object({ items: z.array(syncRunSchema) }).transform((body) => body.items),
])

export type SyncRun = z.infer<typeof syncRunSchema>

/** Orders sync modes (`POST /sync/orders?mode=`): the API's own default is `new`. */
export const ORDER_SYNC_MODES = ['new', 'refresh'] as const
export type OrderSyncMode = (typeof ORDER_SYNC_MODES)[number]

/** `days` of a refresh: the screen allows 1 to 5 whole days and starts on 2 (the API takes more). */
export const ORDER_SYNC_DAYS_MIN = 1
export const ORDER_SYNC_DAYS_MAX = 5
export const ORDER_SYNC_DAYS_DEFAULT = 2

export interface OrderSyncOptions {
  /** `new` = orders created or changed in Shopify since the newest one in the CRM; `refresh` = the last `days` days. */
  mode: OrderSyncMode
  /** Refresh only. */
  days?: number
  /** The store key or domain; empty means the backend's default store. */
  shop?: string | null
}

/** `days` of a products sync: the screen allows 1 to 5 whole days and starts on 2 (the API takes more). */
export const PRODUCT_SYNC_DAYS_MIN = 1
export const PRODUCT_SYNC_DAYS_MAX = 5
export const PRODUCT_SYNC_DAYS_DEFAULT = 2

/** `days` of a customers sync: the screen allows 1 to 5 whole days and starts on 2 (the API takes more). */
export const CUSTOMER_SYNC_DAYS_MIN = 1
export const CUSTOMER_SYNC_DAYS_MAX = 5
export const CUSTOMER_SYNC_DAYS_DEFAULT = 2

export interface CustomerSyncOptions {
  /** The store key or domain; empty means the backend's default store. */
  shop?: string | null
  /**
   * Only the customers changed in Shopify (updated date, not created date) in the last `days`
   * days (1–365); new ones are added and existing ones updated. Left out (`null`), every
   * customer of the store is imported.
   */
  days?: number | null
}

export interface ProductSyncOptions {
  /** The store key or domain; empty means the backend's default store. */
  shop?: string | null
  /**
   * Only the products changed in Shopify in the last `days` days (1–365); they are added when
   * new and updated otherwise. Left out (`null`), every product of the store is imported.
   */
  days?: number | null
}

/** A collections sync can take a while (it answers only when it is done): longer than a normal request. */
export const COLLECTION_SYNC_TIMEOUT_MS = 180_000

export interface CollectionSyncOptions {
  /** The store key or domain; empty means every connected store (administrators) / the default one. */
  shop?: string | null
  /**
   * `true` copies the products of every collection again, not only of the changed ones (first run /
   * repair); `false` (the API's default) only the changed ones.
   */
  allProducts?: boolean
}

/**
 * What `POST /sync/collections` answers: `{ code, status, message, result: [{ shop, run_id,
 * collections, updated, unchanged, removed, product_links, left_for_next_sync, error }] }`, one entry
 * per store. Every figure is read leniently: a missing or odd one is `null`, never a failed sync.
 */
const collectionSyncItemSchema = z.object({
  shop: z.string().nullish().catch(null),
  run_id: z.string().nullish().catch(null),
  collections: z.number().nullish().catch(null),
  updated: z.number().nullish().catch(null),
  unchanged: z.number().nullish().catch(null),
  removed: z.number().nullish().catch(null),
  product_links: z.number().nullish().catch(null),
  left_for_next_sync: z.number().nullish().catch(null),
  error: z.string().nullish().catch(null),
})

const collectionSyncResponseSchema = z.object({
  message: z.string().nullish().catch(null),
  result: z.array(collectionSyncItemSchema).nullish().catch(null),
})

/** One store's part of a finished collections sync. */
export interface CollectionSyncResult {
  shop: string | null
  /** Collections the store has (read). */
  collections: number
  updated: number
  unchanged: number
  removed: number
  /** Product-to-collection links copied. */
  productLinks: number
  /** Collections whose products are still to be copied by the next sync (a long run is split). */
  leftForNextSync: number
  /** Why this store's sync failed, when it did. */
  error: string | null
}

export interface CollectionSyncAnswer {
  message: string
  results: CollectionSyncResult[]
}

/** `POST /inventory/sync`: a stock check of a store takes about 8 seconds for 2,000 variants. */
export const INVENTORY_SYNC_TIMEOUT_MS = 120_000

export interface InventorySyncOptions {
  /** The store key or domain; empty means the default store. */
  shop?: string | null
  /** `true` only counts the differences with Shopify and saves nothing (the API's default); `false` saves them. */
  dryRun?: boolean
}

/** One store's counts from a stock check: whatever numbers the backend reports, under readable names. */
export interface InventorySyncResult {
  shop: string | null
  counts: { label: string; value: number }[]
}

export interface InventorySyncAnswer {
  /** The backend's own words. */
  message: string
  results: InventorySyncResult[]
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** "variants_checked" → "Variants checked". */
function countLabel(key: string): string {
  const words = key.replace(/[_-]+/g, ' ').trim().toLowerCase()
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : key
}

/** The numbers of one answer object (and of a `counts` object inside it), under readable names. */
function countsOf(value: Record<string, unknown>): { label: string; value: number }[] {
  const found: { label: string; value: number }[] = []
  const add = (record: Record<string, unknown>) => {
    for (const [key, entry] of Object.entries(record)) {
      if (typeof entry === 'number' && Number.isFinite(entry) && key !== 'code') {
        found.push({ label: countLabel(key), value: entry })
      }
    }
  }
  add(value)
  if (isRecord(value.counts)) add(value.counts)
  return found
}

/** The store an answer names: its `shop` / `shop_key` / `store` text, or the `key` / `name` of a shop object. */
function shopOf(value: Record<string, unknown>): string | null {
  for (const name of ['shop', 'shop_key', 'store']) {
    const found = value[name]
    if (typeof found === 'string' && found.trim()) return found.trim()
    if (isRecord(found)) {
      const label = found.name ?? found.key
      if (typeof label === 'string' && label.trim()) return label.trim()
    }
  }
  return null
}

/**
 * Reads the answer of `POST /inventory/sync` — `{ code, status, message, result }` — leniently: the
 * backend's own `message`, and the counts of each store, from `result` (an object, or a list of them),
 * else from the answer itself. A missing or odd part is empty, never a failed sync.
 */
export function readInventorySync(data: unknown): InventorySyncAnswer {
  const body = isRecord(data) ? data : {}
  const message = typeof body.message === 'string' ? body.message.trim() : ''
  const payload = body.result ?? body.results ?? body.counts ?? null
  const rows = Array.isArray(payload) ? payload : payload === null ? [] : [payload]
  const results = rows
    .filter(isRecord)
    .map((row) => ({ shop: shopOf(row), counts: countsOf(row) }))
  if (results.length === 0) {
    const flat = countsOf(body)
    if (flat.length > 0) results.push({ shop: shopOf(body), counts: flat })
  }
  return { message, results }
}

/** One push of this product to its store. */
const productPushSchema = z.object({
  id: z.string(),
  /** What was pushed (a product) and its id. */
  entity: z.string().nullish(),
  entity_id: z.string().nullish(),
  action: z.string().default(''),
  status: z.string(),
  attempts: z.number().default(0),
  error: z.string().nullish(),
  created_at: z.string(),
  /** The fields this push carried. */
  changes: z.record(z.string(), z.unknown()).nullish(),
  finished_at: z.string().nullish(),
})

/** The history arrives as a bare list, or inside an envelope's `items` ({ code, status, message, items }). */
const productPushListSchema = z.union([
  z.array(productPushSchema),
  z.object({ items: z.array(productPushSchema) }).transform((body) => body.items),
])

export type ProductWriteResult = z.infer<typeof productWriteResultSchema>
export type ProductPush = z.infer<typeof productPushSchema>

/** The kinds of change the product history can be narrowed to (the API's own `group` values). */
export const PRODUCT_ACTIVITY_GROUPS = [
  'title',
  'description',
  'category',
  'tags',
  'collections',
  'price',
  'variants',
  'stock',
  'images',
  'status',
  'seo',
  'metafields',
  'options',
  'other',
] as const

/** Where a change was made (the API's own `source` values). */
export const PRODUCT_ACTIVITY_SOURCES = ['crm', 'shopify', 'csv_import'] as const

/** The query of `GET /products/{id}/activity` (empty ones are left out). */
export interface ProductActivityParams {
  group?: string
  source?: string
  /** Store key or domain; empty or `all` = every store. */
  shop?: string
  page: number
  /** 1–100. */
  page_size: number
}

const productActivityItemSchema = z.object({
  id: z.union([z.number(), z.string()]),
  /** The variant the change was on (its SKU / id as the backend names it); null for the whole product. */
  variant: z.union([z.string(), z.number()]).nullish(),
  /** `crm`, `shopify` or `csv_import`. */
  source: z.string().nullish(),
  /** `update`, `create`… */
  action: z.string().nullish(),
  field: z.string().nullish(),
  field_label: z.string().nullish(),
  field_group: z.string().nullish(),
  /**
   * A ready sentence for some lines (a collection's "Product position": "'Anchor Miller Box' moved
   * from place 15 to place 4."); empty for the others. Shown as text.
   */
  summary: z.string().nullish(),
  // Before and after can be text, a number, a yes / no or a list: shown as text, never as markup.
  old_value: z.unknown(),
  new_value: z.unknown(),
  user: z.object({ id: z.string().nullish(), full_name: z.string().nullish() }).nullish(),
  changed_by: z.string().nullish(),
  push_status: z.string().nullish(),
  created_at: z.string().nullish(),
  /** True when the Revise button may be shown for this line. */
  can_revise: z.boolean().nullish(),
  /** Why there is no Revise button (or "Already put back on …"); shown as the backend wrote it. */
  revise_note: z.string().nullish(),
  /** Lines saved together share this; it feeds "Revise all" and follows `GET /products/{id}/sync`. */
  push_id: z.union([z.string(), z.number()]).nullish(),
})

const productActivityResponseSchema = z.object({
  items: z.array(productActivityItemSchema),
  page: z.number(),
  page_size: z.number(),
  total: z.number(),
  total_pages: z.number(),
  has_next: z.boolean(),
})

/** The kinds of change the order history can be narrowed to (the API's own `group` values). */
export const ORDER_ACTIVITY_GROUPS = [
  'created',
  'payment',
  'fulfillment',
  'tracking',
  'status',
  'note',
  'tags',
  'contact',
  'addresses',
  'line_items',
  'shipping',
  'discounts',
  'refunds',
  'returns',
  'other',
] as const

/** The kinds of change the collection history can be narrowed to (the API's own `group` values). */
export const COLLECTION_ACTIVITY_GROUPS = [
  'created',
  'title',
  'description',
  'rules',
  'products',
  'image',
  'seo',
  'metafields',
  'other',
] as const

/** The query of `GET /collections/{id}/activity` and `GET /orders/{id}/activity` (empty ones are left out). */
export type OrderActivityParams = ProductActivityParams

// An order's history rows have the same shape as a product's.
/** The kinds of change the customer history can be narrowed to (the API's own `group` values). */
export const CUSTOMER_ACTIVITY_GROUPS = [
  'created',
  'name',
  'contact',
  'addresses',
  'tags',
  'lock_access',
  'notes',
  'marketing',
  'tax',
  'account',
  'metafields',
  'other',
] as const

/** The kinds of change the user history can be narrowed to (the API's own `group` values). */
export const USER_ACTIVITY_GROUPS = [
  'created',
  'name',
  'contact',
  'role',
  'status',
  'stores',
  'permissions',
  'employment',
  'reminders',
  'security',
  'other',
] as const

export type UserHistoryParams = ProductActivityParams
export type UserHistoryItem = z.infer<typeof productActivityItemSchema>
export type UserHistoryResponse = z.infer<typeof productActivityResponseSchema>
export type CustomerHistoryParams = ProductActivityParams
export type CustomerHistoryItem = z.infer<typeof productActivityItemSchema>
export type CustomerHistoryResponse = z.infer<typeof productActivityResponseSchema>
export type CollectionActivityParams = ProductActivityParams
export type CollectionActivityItem = z.infer<typeof productActivityItemSchema>
export type CollectionActivityResponse = z.infer<typeof productActivityResponseSchema>
export type OrderActivityItem = z.infer<typeof productActivityItemSchema>
export type OrderActivityResponse = z.infer<typeof productActivityResponseSchema>

export type ProductActivityItem = z.infer<typeof productActivityItemSchema>
export type ProductActivityResponse = z.infer<typeof productActivityResponseSchema>

/** Statuses the API accepts for an edit (a product can't be edited *to* "unlisted"). */
export const PRODUCT_EDIT_STATUSES = ['ACTIVE', 'DRAFT', 'ARCHIVED'] as const
/** `DELETE /products/{id}?mode=`: archive (the default, reversible) or delete (permanent in Shopify). */
export const PRODUCT_DELETE_MODES = ['archive', 'delete'] as const
export type ProductDeleteMode = (typeof PRODUCT_DELETE_MODES)[number]

export const INVENTORY_POLICIES = ['DENY', 'CONTINUE'] as const
export const WEIGHT_UNITS = ['GRAMS', 'KILOGRAMS', 'OUNCES', 'POUNDS'] as const
export const MEDIA_TYPES = ['IMAGE', 'VIDEO', 'EXTERNAL_VIDEO', 'MODEL_3D'] as const

export type ProductEditStatus = (typeof PRODUCT_EDIT_STATUSES)[number]
export type InventoryPolicy = (typeof INVENTORY_POLICIES)[number]
export type WeightUnit = (typeof WEIGHT_UNITS)[number]
/** Units of a packed size: cm and in. */
export const DIMENSION_UNITS = ['CENTIMETERS', 'INCHES'] as const
export type DimensionUnit = (typeof DIMENSION_UNITS)[number]

/** A variant's packed size, as the API takes it (numbers). */
export interface PackedDimensionsInput {
  length: number
  width: number
  height: number
  unit: DimensionUnit
}
export type MediaType = (typeof MEDIA_TYPES)[number]

/** An option to rename (`name` is the current one) and/or whose values to rename. */
export interface ProductOptionUpdate {
  name: string
  new_name?: string
  values_rename?: { from: string; to: string }[]
}

/** Stock of one variant at one Shopify location. */
export interface ProductVariantStock {
  location_id: number
  available: number
}

/** Update an existing variant (give `id`) or create one (no id, give `option_values`). */
export interface ProductVariantInput {
  /** CRM variant id to update; omit to create a new variant. */
  id?: string
  /** New variant only: one value per product option, in option order. */
  option_values?: string[]
  /** A number or decimal string, ≥ 0. */
  price?: string | number
  compare_at_price?: string | number | null
  sku?: string
  barcode?: string
  taxable?: boolean
  tax_code?: string
  inventory_policy?: InventoryPolicy
  /** Track stock in Shopify. */
  tracked?: boolean
  requires_shipping?: boolean
  cost?: string | number | null
  weight?: string | number | null
  weight_unit?: WeightUnit
  /** The packed size: all three above 0, or all 0 to clear it. */
  packed_dimensions?: PackedDimensionsInput
  /** Two letters, e.g. "GB"; null clears it. */
  country_code_of_origin?: string | null
  /** 6 to 13 digits, e.g. "392310"; null clears it. */
  harmonized_system_code?: string | null
  /** Stock to set per Shopify location. */
  stock?: ProductVariantStock[]
  /** Product image (CRM attachment id) to show for this variant. */
  image_attachment_id?: string | null
  /** New variant: a public https picture address for it (max 2000 characters). */
  image_url?: string
  /** Take the picture off this variant (the product keeps it). */
  remove_image?: boolean
  /** Variant metafields to set / delete. */
  metafields?: ProductMetafieldInput[]
  metafields_remove?: ProductMetafieldRemoval[]
}

/** A metafield to set (created, or its value replaced). `type` is Shopify's, e.g. `json_string`. */
export interface ProductMetafieldInput {
  namespace: string
  key: string
  type: string
  value: string
}

/** A metafield to delete. */
export interface ProductMetafieldRemoval {
  namespace: string
  key: string
}

/** What the backend is told about a file the user chose, to get a place to upload it. */
export interface UploadTargetRequest {
  filename: string
  mime_type: string
  size_bytes: number
  media_type: MediaType
}

/**
 * Where to send a file: the answer of `POST /products/{id}/media/upload-target`. It is
 * read leniently (the spec doesn't show it): the upload address (`url` / `upload_url`),
 * the form fields to send with it (`parameters`, a list of `{ name, value }` or a plain
 * object), the HTTP method when it says one, and `resource_url` — the address that then goes
 * in `url` of `POST /products/{id}/media`. The fields can sit at the top, or under
 * `result` / `target` / `upload` / `data`.
 */
export const uploadTargetSchema = z.object({
  uploadUrl: z.string().min(1),
  resourceUrl: z.string().min(1),
  method: z.enum(['POST', 'PUT']),
  parameters: z.array(z.object({ name: z.string(), value: z.string() })),
})
export type UploadTarget = z.infer<typeof uploadTargetSchema>

const targetFieldsSchema = z.object({
  url: z.string().nullish(),
  upload_url: z.string().nullish(),
  uploadUrl: z.string().nullish(),
  resource_url: z.string().nullish(),
  resourceUrl: z.string().nullish(),
  method: z.string().nullish(),
  http_method: z.string().nullish(),
  parameters: z
    .union([
      z.array(z.object({ name: z.string(), value: z.string().nullish() })),
      z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])),
    ])
    .nullish(),
  fields: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).nullish(),
})

/**
 * The address of the picture `POST /products/media/upload` stored. The answer is
 * `{ code, status, message, upload: { accepted, rejected, items: [{ file_name, …, url, error }], message } }`
 * (`items` at the top is accepted too): the first item's `url`. An item the store rejected carries its
 * own `error`, and an answer without an address is reported with the backend's own words — nothing
 * is made up here.
 */
export function readUploadedMediaUrl(data: unknown): string {
  const root = asRecord(data)
  const upload = asRecord(root?.upload)
  const lists = [upload?.items, root?.items]
  let first: Record<string, unknown> | null = null
  for (const list of lists) {
    if (Array.isArray(list) && list.length > 0) {
      first = asRecord(list[0])
      break
    }
  }
  const failure = typeof first?.error === 'string' ? first.error.trim() : ''
  if (failure) throw new ApiError(failure, {})
  for (const holder of [first, upload, root]) {
    for (const name of ['url', 'resource_url', 'src']) {
      const value = holder?.[name]
      if (typeof value === 'string' && value.trim() !== '') return value.trim()
    }
  }
  const message =
    [upload?.message, root?.message].find(
      (value): value is string => typeof value === 'string' && value.trim() !== '',
    ) ?? ''
  throw new ApiError(message || 'The upload did not return the picture’s address.', {})
}

/** Finds the upload target in the backend's answer, wherever it nests it. */
export function readUploadTarget(data: unknown): UploadTarget {
  const holders = ['result', 'target', 'upload', 'data']
  const candidates: unknown[] = [data]
  if (typeof data === 'object' && data !== null) {
    for (const key of holders) {
      const inner = (data as Record<string, unknown>)[key]
      if (typeof inner === 'object' && inner !== null) candidates.push(inner)
    }
  }
  for (const candidate of candidates) {
    const parsed = targetFieldsSchema.safeParse(candidate)
    if (!parsed.success) continue
    const fields = parsed.data
    const uploadUrl = fields.upload_url ?? fields.uploadUrl ?? fields.url
    const resourceUrl = fields.resource_url ?? fields.resourceUrl
    if (!uploadUrl || !resourceUrl) continue
    const given = fields.parameters ?? fields.fields ?? []
    const parameters = Array.isArray(given)
      ? given.map((item) => ({ name: item.name, value: item.value ?? '' }))
      : Object.entries(given).map(([name, value]) => ({ name, value: String(value) }))
    const method = (fields.method ?? fields.http_method ?? '').toUpperCase()
    return {
      uploadUrl,
      resourceUrl,
      method: method === 'PUT' ? 'PUT' : 'POST',
      parameters,
    }
  }
  throw new ApiError('The store did not give an address to upload the file to.')
}

/** A picture or video to attach, by public https URL. */
export interface ProductMediaInput {
  url: string
  alt?: string
  media_type?: MediaType
}

/**
 * Body of `PUT /products/{id}`: any subset of fields — anything left out is
 * unchanged. List fields named `…_add` / `…_remove` change a list without
 * replacing it.
 */
export interface ProductUpdateBody {
  title?: string
  description_html?: string
  vendor?: string
  product_type?: string
  status?: ProductEditStatus
  handle?: string
  /** With a new `handle`: also make the old web address redirect to the new one. */
  redirect_new_handle?: boolean
  /** Replace the whole tag list. */
  tags?: string[]
  tags_add?: string[]
  tags_remove?: string[]
  seo?: { title?: string; description?: string }
  template_suffix?: string
  /** The category, by name (e.g. "Food Container Covers"). */
  category?: string
  /** Names of the collections to put the product in (e.g. "Food Packaging"). */
  collections_add?: string[]
  /** Names of the collections to take the product out of (e.g. "Hot Food Packaging"). */
  collections_remove?: string[]
  /** Whether a name in `collections_add` the store lacks is made (false: it is refused). */
  collections_create?: boolean
  /** Rename an option and/or some of its values (`{ from, to }`). */
  options_update?: ProductOptionUpdate[]
  /** New product options (Size → Small, Large). */
  options_add?: { name: string; values: string[] }[]
  variants?: ProductVariantInput[]
  /** CRM variant ids to delete in Shopify. */
  variants_remove?: string[]
  /** Product metafields to set (created, or the value replaced) / delete. */
  metafields?: ProductMetafieldInput[]
  metafields_remove?: ProductMetafieldRemoval[]
  media_add?: ProductMediaInput[]
  /** Change the alt text of existing images. */
  media_update?: { attachment_id: string; alt: string }[]
  /** CRM attachment ids. */
  media_remove?: string[]
  /** Attachment ids in the wanted order (first = featured). */
  media_order?: string[]
}

export type ProductDetail = z.infer<typeof productDetailSchema>
export type ProductVariant = z.infer<typeof productVariantSchema>
export type ProductImage = z.infer<typeof productImageSchema>

export type ProductStatus = z.infer<typeof productStatusSchema>
export type ProductSort = z.infer<typeof productSortSchema>
export type ProductListItem = z.infer<typeof productListItemSchema>
export type ProductListResponse = z.infer<typeof productListResponseSchema>

/** Which date `from` / `to` of `GET /products` filter: when created, or last updated (in Shopify). */
export const PRODUCT_DATE_FIELDS = ['created', 'updated'] as const
export type ProductDateField = (typeof PRODUCT_DATE_FIELDS)[number]

/** Query parameters accepted by `GET /products` (all optional). */
export interface ProductListParams {
  search?: string
  status?: ProductStatus
  /** Store key or domain; omit for every store. */
  shop?: string
  product_type?: string
  tag?: string
  min_price?: number
  max_price?: number
  in_stock?: boolean
  /** Only the products changed in the last this many days — `changed_days=7` is the **Changed in last 7 days** card. */
  changed_days?: number
  /** Only the products of one selling level (by all-time order count). */
  selling_level?: SellingLevel
  /** The date `from` / `to` apply to (the API's default is `created`). */
  date_field?: ProductDateField
  /** First day, included (`YYYY-MM-DD`, UK time). */
  from?: string
  /** Last day, included (`YYYY-MM-DD`, UK time). */
  to?: string
  sort?: ProductSort
  order?: 'asc' | 'desc'
  page?: number
  page_size?: number
}

/**
 * Query parameters accepted by `GET /products/export` (all optional). The answer is a CSV
 * file in Shopify's product-import layout: one row per variant/image, a column per
 * metafield when `metafields` is on. There is no paging — one call returns every match.
 */
export interface ProductExportParams {
  /** Lower case here, unlike the list's `status`. */
  status?: 'active' | 'draft' | 'archived'
  search?: string
  /** Shopify product ids, comma-separated. */
  ids?: string
  /** Product handles, comma-separated. */
  handles?: string
  vendor?: string
  product_type?: string
  tag?: string
  collection_id?: string
  /** Add a column for every product metafield. */
  metafields?: boolean
  /** Store key or domain; omit for every store. */
  shop?: string
}

/** The export reads every product in one call, so it gets longer than the usual 15 s. */
export const PRODUCT_EXPORT_TIMEOUT_MS = 120_000

/** Sending a CSV and having it read and planned takes longer than the usual 15 s. */
export const PRODUCT_IMPORT_TIMEOUT_MS = 120_000

// --- Collections (GET /collections, GET /collections/{id}) ------------------------

/** One row of `GET /collections`. */
const collectionListItemSchema = z.object({
  id: z.string(),
  shopify_id: z.number().nullish(),
  title: z.string(),
  handle: z.string(),
  /** "smart" (filled by rules) or "custom" (picked by hand). */
  collection_type: z.string().nullish(),
  /** False for a smart collection: its products come from its rules. */
  editable: z.boolean().nullish(),
  sort_order: z.string().nullish(),
  image_url: z.string().nullish(),
  products_count: z.number().nullish(),
  shop: shopRefSchema.nullish(),
  shopify_updated_at: z.string().nullish(),
  // The Created at / Created by / Updated at / Updated by columns, as the list answer carries
  // them: dates as ISO text, names as text or a user object. Read leniently (see `personName`), so
  // a value of an unexpected kind can never fail the list; a dash shows until the backend sends it.
  created_at: z.unknown().optional(),
  created_by: z.unknown().optional(),
  last_updated_at: z.unknown().optional(),
  last_updated_by: z.unknown().optional(),
  // The same facts under the other names the list answer may use (see `firstPresent`).
  updated_at: z.unknown().optional(),
  updated_by: z.unknown().optional(),
  updated_by_name: z.unknown().optional(),
  last_updated_by_name: z.unknown().optional(),
  created_by_name: z.unknown().optional(),
  /**
   * A smart collection's conditions, as the list answer carries them: what each checks (`column`),
   * how (`relation`) and its value (`condition`) — the table writes them as "Tag includes b2b".
   * A rule set that does not fit is left out rather than failing the list.
   */
  rule_set: z
    .object({
      conditions: z
        .array(
          z.object({
            column: z.string().nullish().catch(null),
            relation: z.string().nullish().catch(null),
            condition: z.union([z.string(), z.number()]).transform(String).nullish(),
          }),
        )
        .default([]),
    })
    .nullish()
    .catch(null),
})

const collectionListResponseSchema = z.object({
  items: z.array(collectionListItemSchema),
  page: z.number(),
  page_size: z.number(),
  total: z.number(),
  total_pages: z.number(),
  has_next: z.boolean(),
})

/** A price as the API sends it: a decimal string ("12.50") or a number. */
const priceSchema = z.union([z.string(), z.number()]).nullish()

/** One product of a collection (the details answer's `products`, `GET …/products`'s `items`). */
/** A whole number sent as a number or as text; anything else reads as missing. */
const looseNumber = z
  .union([
    z.number(),
    z
      .string()
      .regex(/^-?\d+(\.\d+)?$/)
      .transform(Number),
  ])
  .nullish()
  .catch(null)
/** A text value; anything else reads as missing. */
const looseText = z.string().nullish().catch(null)

const collectionProductSchema = z.object({
  id: z.union([z.string(), z.number()]).transform(String),
  shopify_id: looseNumber,
  title: z
    .string()
    .nullish()
    .transform((title) => title ?? ''),
  handle: looseText,
  status: looseText,
  total_inventory: looseNumber,
  image_url: looseText,
  /** Its place in the collection's own order in Shopify. */
  position: looseNumber,
  vendor: looseText,
  product_type: looseText,
  sku: looseText,
  price_min: priceSchema.catch(null),
  price_max: priceSchema.catch(null),
})

/** One condition of a smart collection, with the backend's own wording ("Price is greater than 10"). */
const collectionConditionSchema = z.object({
  column: z.string(),
  relation: z.string(),
  condition: z.union([z.string(), z.number()]).transform(String).nullish(),
  label: z.string().nullish(),
})

/**
 * Which page of a collection's products the details answer holds, and the filters it was read
 * with. `status_counts` (products per status) and `product_types` cover the **whole**
 * collection, whatever the filters — they feed the Products tab's Status and Type dropdowns.
 * Read leniently, so an odd value never fails the page.
 */
const collectionProductsPageSchema = z.object({
  page: z.number(),
  page_size: z.number(),
  total: z.number(),
  total_pages: z.number(),
  has_next: z.boolean().nullish(),
  sort: z.string().nullish(),
  status: z
    .union([z.array(z.string()), z.string()])
    .nullish()
    .catch(undefined),
  product_type: z.string().nullish().catch(undefined),
  status_counts: z.record(z.string(), z.number()).nullish().catch(undefined),
  product_types: z.array(z.string()).nullish().catch(undefined),
})

/**
 * `GET /collections/{id}` answers `{ collection }`, with **one page** of its products
 * (`products` + `products_page`); a smart collection also has its `rule_set`.
 */
const collectionDetailSchema = collectionListItemSchema.extend({
  shopify_gid: z.string().nullish(),
  description_html: z.string().nullish(),
  rules: z.unknown().nullish(),
  /** A smart collection's conditions (null for a manual one). */
  rule_set: z
    .object({
      match: z.string().nullish(),
      conditions: z.array(collectionConditionSchema).default([]),
    })
    .nullish(),
  seo_title: z.string().nullish(),
  seo_description: z.string().nullish(),
  /** The metafield values the collection has (read by `readCollectionMetafieldValues`). */
  metafields: z.unknown().nullish(),
  image_alt: z.string().nullish(),
  products: z.array(collectionProductSchema).default([]),
  products_page: collectionProductsPageSchema.nullish(),
})

const collectionDetailResponseSchema = z.object({ collection: collectionDetailSchema })

/**
 * `POST /collections` answers `{ code: 201, status, message, collection }`, the collection
 * as `GET /collections/{id}` has it (with its products). Only the collection is required.
 */
const collectionCreateResponseSchema = z.object({
  message: z.string().nullish(),
  collection: collectionDetailSchema,
})

/** One condition of a smart collection, as sent (`condition` is "" for a yes/no column). */
export interface CollectionRuleCondition {
  column: string
  relation: string
  condition: string
}

/** A smart collection's conditions: products must match `all` or `any` of them (1–60). */
export interface CollectionRules {
  match: 'all' | 'any'
  conditions: CollectionRuleCondition[]
}

/**
 * The body of `POST /collections`. A **manual** collection sends `products` (CRM ids, ≤ 250), a
 * **smart** one sends `rules` — never both. Only `shop` and `title` are required.
 */
/**
 * One metafield value of a collection, sent as `metafields: [...]` of `POST /collections` and
 * `PUT /collections/{ref}`: the metafield's `namespace` and `key`, and its `value` — the text (HTML for
 * a rich text one) or, for a reference metafield, the ids of the chosen entries. An empty value clears it.
 */
export interface CollectionMetafieldWrite {
  namespace: string
  key: string
  value: string | string[]
}

/** The query of `GET /collections/metaobjects` (all optional). */
export interface MetaobjectParams {
  /** The reference metafield, e.g. `custom.faq_section_metafield`. */
  metafield?: string
  /** Or the metaobject definition's own id. */
  definition_id?: string
  /** Comma-separated entry ids, to show those entries by name. */
  ids?: string
  /** Words in the entry. */
  search?: string
  /** 1–100 (50 by default). */
  first?: number
  /** The previous page's `next_cursor`. */
  after?: string
  /** Store key or domain. */
  shop?: string
}

/** The body of `POST /collections/metafield-definitions` ("Add definition"). */
export interface MetafieldDefinitionBody {
  name: string
  description?: string
  /** Shopify's type, e.g. `rich_text_field`. */
  type: string
  shop: string
}

export interface CollectionCreateBody {
  /** The new collection's name (unique in the store). */
  title: string
  /** The store's key (`polymer-uk`). */
  shop: string
  /** CRM ids of the products to put in it straight away (manual collections). */
  products?: string[]
  /** The conditions that pick its products (smart collections). */
  rules?: CollectionRules
  /** Values for the store's collection metafields (the short description, the FAQ entries…). */
  metafields?: CollectionMetafieldWrite[]
  description_html?: string
  image_url?: string
  image_alt?: string
  /** ≤ 70 characters. */
  seo_title?: string
  /** ≤ 320 characters. */
  seo_description?: string
  /** How its products are ordered (`ALPHA_ASC`, `BEST_SELLING`, `MANUAL`…). */
  sort_order?: string
}

/**
 * The body of `PUT /collections/{id}?shop=` — only what changes. `products_add` /
 * `products_remove` are for a manual collection, `rules` (the whole new set) for a smart one.
 */
export interface CollectionUpdateBody {
  title?: string
  handle?: string
  /** With a new handle: also redirect the old address (the API's default is true). */
  redirect_old_handle?: boolean
  description_html?: string
  image_url?: string
  image_alt?: string
  remove_image?: boolean
  /** "" clears it. */
  seo_title?: string
  /** "" clears it. */
  seo_description?: string
  sort_order?: string
  products_add?: string[]
  products_remove?: string[]
  rules?: CollectionRules
  /** Metafield values to set (an empty value clears it); the others stay as they are. */
  metafields?: CollectionMetafieldWrite[]
}

/** How a collection's products are sorted on its page (`position` = Shopify's own order). */
export const COLLECTION_PRODUCT_SORTS = [
  'position',
  'title',
  'price',
  'inventory',
  'created',
  'updated',
] as const
export type CollectionProductSort = (typeof COLLECTION_PRODUCT_SORTS)[number]

/** Query parameters of a collection's products (details and `GET …/products`). */
export interface CollectionProductsParams {
  page?: number
  /** 1–100 (the API's default is 20). */
  page_size?: number
  /** Product title or SKU contains this text (≤ 200). */
  search?: string
  sort?: CollectionProductSort
  order?: 'asc' | 'desc'
  /**
   * Comma-separated product statuses (`active`, `draft`, `archived`, `unlisted`); empty = every
   * status. Documented on `GET /collections/{id}`.
   */
  status?: string
  /** Only products of this product type (any letter case), from `products_page.product_types`. */
  product_type?: string
  shop?: string
}

/** The product statuses a collection's products can be filtered by (`status`). */
export const COLLECTION_PRODUCT_STATUSES = [
  'active',
  'draft',
  'archived',
  'unlisted',
] as const

/** One move of `POST …/products/reorder`: a product (its `id`) and its new place, 1 = first. */
export interface CollectionProductMove {
  product: string
  position: number
}

/** `GET /collections/{id}/products`: one page of a collection's products. */
const collectionProductsResponseSchema = z.object({
  items: z.array(collectionProductSchema),
  page: z.number(),
  page_size: z.number(),
  total: z.number(),
  total_pages: z.number(),
  has_next: z.boolean().nullish(),
  sort: z.string().nullish(),
})

/**
 * Reads `GET /collections/{id}/products` leniently: the rows under `items` or `products`, the
 * paging at the top or in `products_page` / `pagination`, the whole answer possibly wrapped in
 * `result` / `data`, numbers as numbers or text. Missing paging is worked out from what was asked.
 */
function readCollectionProducts(
  data: unknown,
  params: CollectionProductsParams,
): CollectionProductsResponse {
  let body: unknown = data
  for (const key of ['result', 'data']) {
    if (isRecord(body) && isRecord(body[key])) body = body[key]
  }
  if (isRecord(body) && isRecord(body.collection)) body = body.collection
  const root = isRecord(body) ? body : {}
  const paging = [root.products_page, root.pagination, root.meta].find(isRecord) ?? {}
  const rows = [root.items, root.products].find(Array.isArray) ?? []
  const items = z.array(collectionProductSchema).parse(rows)
  const number = (key: string, fallback: number) => {
    const parsed = looseNumber.parse(paging[key] ?? root[key])
    return typeof parsed === 'number' && Number.isFinite(parsed) ? parsed : fallback
  }
  const page = number('page', params.page ?? 1)
  const pageSize = number('page_size', params.page_size ?? Math.max(items.length, 1))
  const total = number('total', (page - 1) * pageSize + items.length)
  const totalPages = number(
    'total_pages',
    Math.max(1, Math.ceil(total / Math.max(pageSize, 1))),
  )
  const hasNext = paging.has_next ?? root.has_next
  const sort = paging.sort ?? root.sort
  return collectionProductsResponseSchema.parse({
    items,
    page,
    page_size: pageSize,
    total,
    total_pages: totalPages,
    has_next: typeof hasNext === 'boolean' ? hasNext : page < totalPages,
    sort: typeof sort === 'string' ? sort : null,
  })
}

/** `GET /collections/rule-options` answers `{ options }`: what the conditions form offers. */
const collectionRuleOptionsSchema = z.object({
  options: z.object({
    match: z.array(z.object({ value: z.string(), label: z.string() })).default([]),
    columns: z
      .array(
        z.object({
          column: z.string(),
          label: z.string(),
          /** `text`, `number` or `boolean` (no value box). */
          value_type: z.string(),
          relations: z
            .array(z.object({ value: z.string(), label: z.string() }))
            .default([]),
        }),
      )
      .default([]),
    sort_orders: z.array(z.string()).default([]),
  }),
})

/**
 * The answer of `POST /collections/rules/preview`: the products (as `GET /products` lists them) that
 * match the conditions, with the paging. Read leniently — only what the preview shows is required.
 */
const collectionRulePreviewSchema = z.object({
  items: z
    .array(
      z.object({
        id: z.string(),
        title: z.string(),
        image_url: z.string().nullish(),
        status: z.string().nullish(),
        price_min: priceSchema,
        currency: z.string().nullish(),
      }),
    )
    .default([]),
  page: z.number().nullish(),
  page_size: z.number().nullish(),
  total: z.number().nullish(),
  total_pages: z.number().nullish(),
  /** The backend's own words, e.g. "21 products match these conditions." */
  message: z.string().nullish(),
})

/** `PUT`, `POST …/refresh`: `{ message, collection }` (the collection with its first products page). */
const collectionWriteResponseSchema = z.object({
  message: z.string().nullish(),
  collection: collectionDetailSchema,
})

/**
 * `DELETE /collections/{ref}` answers `{ code, status, message, deleted: { id, shopify_id, title,
 * handle, products_unlinked, already_gone_in_shopify } }`. Only the message is needed to show; the
 * rest says what went (read leniently: a different shape never turns a done delete into an error).
 */
const collectionDeleteResponseSchema = z.object({
  message: z.string().nullish(),
  deleted: z
    .object({
      id: z.string().nullish(),
      shopify_id: z.number().nullish(),
      title: z.string().nullish(),
      handle: z.string().nullish(),
      products_unlinked: z.number().nullish(),
      already_gone_in_shopify: z.boolean().nullish(),
    })
    .nullish()
    .catch(null),
})

/** What a finished delete reports. */
export interface CollectionDeleteResult {
  message: string
  id: string | null
  handle: string | null
  title: string | null
  /** How many products were taken out of the collection (they are not deleted). */
  productsUnlinked: number | null
  /** The collection was already gone in Shopify; only the CRM's copy was removed. */
  alreadyGoneInShopify: boolean
}

/** What `GET /collections/{ref}/delete-check` says deleting would do. */
export interface CollectionDeleteCheck {
  /** The title says "Do not delete": the API refuses (409) unless `force=true` is sent. */
  protected: boolean
  /** How many products would be taken out of it, when the answer says. */
  productsCount: number | null
  /** The backend's own words about it, when it sends any. */
  message: string
}

/**
 * Reads the delete-check answer leniently (its fields are not documented): the answer itself or
 * under `check` / `result`; `protected` (or `do_not_delete`) as a yes/no; the number of products as
 * `products_count` / `products_unlinked` / `product_count` / `products` (a number or a list).
 */
export function readCollectionDeleteCheck(data: unknown): CollectionDeleteCheck {
  const top = asRecord(data) ?? {}
  const root = asRecord(top.check) ?? asRecord(top.result) ?? top
  const flag = (value: unknown) =>
    value === true || (typeof value === 'string' && value.trim().toLowerCase() === 'true')
  const countOf = (value: unknown): number | null =>
    typeof value === 'number' && Number.isFinite(value)
      ? value
      : Array.isArray(value)
        ? value.length
        : null
  const message = root.message ?? top.message
  return {
    protected:
      flag(root.protected) || flag(root.do_not_delete) || flag(root.is_protected),
    productsCount:
      countOf(root.products_count) ??
      countOf(root.products_unlinked) ??
      countOf(root.product_count) ??
      countOf(root.products),
    message: typeof message === 'string' ? message.trim() : '',
  }
}

export type CollectionProduct = z.infer<typeof collectionProductSchema>
export type CollectionCondition = z.infer<typeof collectionConditionSchema>
export type CollectionProductsResponse = z.infer<typeof collectionProductsResponseSchema>
export type CollectionRuleOptions = z.infer<typeof collectionRuleOptionsSchema>['options']
export type CollectionRuleColumn = CollectionRuleOptions['columns'][number]
export type CollectionRulePreview = z.infer<typeof collectionRulePreviewSchema>
export type CollectionRulePreviewItem = CollectionRulePreview['items'][number]

/**
 * What the preview asks: the store, the same `rules` as `POST /collections` and the page wanted.
 * The backend answers with the products that match them (Shopify's own matching, not a guess).
 */
export interface CollectionRulePreviewBody {
  shop: string
  rules: CollectionRules
  page?: number
  page_size?: number
}

export interface CollectionCreateResult {
  /** What the backend says it did, e.g. "Collection 'Juice Bottles' created in Shopify with 1 product(s).". */
  message: string
  collection: CollectionDetail
}

export type CollectionListItem = z.infer<typeof collectionListItemSchema>
export type CollectionListResponse = z.infer<typeof collectionListResponseSchema>
export type CollectionDetail = z.infer<typeof collectionDetailSchema>

/** Query parameters accepted by `GET /collections` (all optional). */
export interface CollectionListParams {
  search?: string
  type?: 'custom' | 'smart'
  sort?: 'title' | 'products' | 'updated'
  order?: 'asc' | 'desc'
  /** Store key or domain; omit for every store. */
  shop?: string
  page?: number
  page_size?: number
}

// --- Access locks (/access/*) ---------------------------------------------------
// A "lock" hides a product from everyone except customers carrying one of its tags.

export const LOCK_SYNC_STATUSES = ['pending', 'synced', 'error'] as const
export const LOCK_SORTS = ['updated_at', 'title', 'sync_status'] as const
export type LockSyncStatus = (typeof LOCK_SYNC_STATUSES)[number]
export type LockSort = (typeof LOCK_SORTS)[number]

const accessLockSchema = z.object({
  product_id: z.string(),
  shopify_id: z.number().nullish(),
  title: z.string(),
  handle: z.string().nullish(),
  status: z.string().nullish(),
  image_url: z.string().nullish(),
  /** Every tag the product carries (lock tags or not). */
  product_tags: z.array(z.string()).default([]),
  enabled: z.boolean().default(true),
  /** The lock's own tags: a customer with one of them can see the product. */
  tags: z.array(z.string()).default([]),
  hide_from_lists: z.boolean().default(false),
  hide_from_nav: z.boolean().default(false),
  noindex: z.boolean().default(false),
  hide_from_sitemap: z.boolean().default(false),
  manual_locking: z.boolean().default(false),
  message: z.string().nullish(),
  customers_with_access: z.number().nullish(),
  /** `pending`, `synced` or `error` — whether the lock reached the store. */
  sync_status: z.string().nullish(),
  sync_error: z.string().nullish(),
  last_pushed_at: z.string().nullish(),
  updated_at: z.string().nullish(),
  shop: shopRefSchema.nullish(),
})

const accessLockListResponseSchema = z.object({
  message: z.string().nullish(),
  locks: z.array(accessLockSchema),
  page: z.number(),
  page_size: z.number(),
  total: z.number(),
  total_pages: z.number(),
  has_next: z.boolean(),
})

export type AccessLock = z.infer<typeof accessLockSchema>
export type AccessLockListResponse = z.infer<typeof accessLockListResponseSchema>

/** Query parameters of `GET /access/locks`. `shop` is required by the backend. */
export interface AccessLockListParams {
  shop: string
  /** Matches the product's title or handle. */
  search?: string
  tag?: string
  enabled?: boolean
  sync_status?: LockSyncStatus
  sort?: LockSort
  page?: number
  /** 1–100. */
  page_size?: number
}

/**
 * The body of `POST /access/locks` — one call that locks products, gives customers the tags
 * and sets the options. Products are CRM ids, Shopify ids or handles; customers are CRM ids,
 * Shopify ids or emails (max 250 of each, 20 tags). Customers always need tags; products sent
 * without tags get a login-only lock. An option is only applied when it is sent.
 */
export interface AccessLockBody {
  shop: string
  products?: string[]
  /** Adds every product in these collections. */
  collections?: string[]
  customers?: string[]
  tags?: string[]
  enabled?: boolean
  hide_from_lists?: boolean
  hide_from_nav?: boolean
  noindex?: boolean
  hide_from_sitemap?: boolean
  manual_locking?: boolean
  /** The "access denied" message shown to a customer without access. */
  message?: string
}

const updatedUnchangedSchema = z.object({
  updated: z.array(z.string()).default([]),
  unchanged: z.array(z.string()).default([]),
})

/** What a lock/tag write did — read leniently: every count may be missing. */
const accessWriteResponseSchema = z.object({
  message: z.string().nullish(),
  result: z
    .object({
      products: updatedUnchangedSchema.nullish(),
      customers: updatedUnchangedSchema.nullish(),
      created_locks: z.number().nullish(),
      removed_locks: z.number().nullish(),
      new_tags: z.array(z.string()).nullish(),
      queued: z.number().nullish(),
    })
    .nullish(),
})

export type AccessWriteResult = {
  /** What the backend says it did, e.g. "Products: 2 updated, 1 unchanged. …". */
  message: string
  createdLocks: number
  removedLocks: number
  queued: number
}

const accessTagSchema = z.object({
  tag: z.string(),
  label: z.string().nullish(),
  /** True for a tag that locks products (a "key"). */
  is_lock_tag: z.boolean().default(false),
  products: z.number().default(0),
  locked_products: z.number().default(0),
  customers: z.number().default(0),
})

const accessTagListResponseSchema = z.object({
  message: z.string().nullish(),
  tags: z.array(accessTagSchema),
  page: z.number(),
  page_size: z.number(),
  total: z.number(),
  total_pages: z.number(),
  has_next: z.boolean(),
})

export type AccessTag = z.infer<typeof accessTagSchema>
export type AccessTagListResponse = z.infer<typeof accessTagListResponseSchema>

/** Query parameters of `GET /access/tags` (lock tags come first). */
export interface AccessTagListParams {
  shop: string
  /** Contains-match. */
  search?: string
  lock_only?: boolean
  page?: number
  /** 1–200. */
  page_size?: number
}

/**
 * The body of `PUT /access/customers/tags` ("Customer Tags"): add and/or remove tags on
 * customers (emails, CRM ids or Shopify ids). **The field names are an assumption** (the same as
 * `PUT /access/tags`): check the backend's description and the Network tab.
 */
export interface AccessCustomerTagsBody {
  shop: string
  customers: string[]
  tags_add?: string[]
  tags_remove?: string[]
}

/** The body of `PUT /access/tags`: add and/or remove tags on products and customers. */
export interface AccessTagsUpdateBody {
  shop: string
  products?: string[]
  customers?: string[]
  tags_add?: string[]
  tags_remove?: string[]
}

/** A lock tag with how many locked products share it (giving it changes access to all of them). */
const lockCustomerTagSchema = z.object({
  tag: z.string(),
  label: z.string().nullish(),
  locked_products: z.coerce.number().nullish(),
})

/**
 * One customer who can see a locked product. Read leniently: the name may come as `name`,
 * `full_name` or first + last name, and `tags` (the lock tags the customer holds) as words or as
 * `{ tag }` objects.
 */
const lockCustomerSchema = z
  .object({
    id: z.union([z.string(), z.number()]).nullish(),
    customer_id: z.union([z.string(), z.number()]).nullish(),
    shopify_id: z.union([z.string(), z.number()]).nullish(),
    name: z.string().nullish(),
    full_name: z.string().nullish(),
    first_name: z.string().nullish(),
    last_name: z.string().nullish(),
    email: z.string().nullish(),
    phone: z.string().nullish(),
    company: z.string().nullish(),
    // The lock tags the customer holds. The answer sends them as `matched_tags`; other names are
    // read too, as a list of words, of `{ tag }` objects or as one comma-separated text.
    // `.optional()`: a field the answer leaves out must not fail the whole list.
    tags: z.unknown().optional(),
    matched_tags: z.unknown().optional(),
    lock_tags: z.unknown().optional(),
    matching_tags: z.unknown().optional(),
    access_tags: z.unknown().optional(),
    customer_tags: z.unknown().optional(),
    created_at: z.string().nullish(),
  })
  .transform((customer) => ({
    id: String(
      customer.id ?? customer.customer_id ?? customer.shopify_id ?? customer.email ?? '',
    ),
    name:
      customer.name?.trim() ||
      customer.full_name?.trim() ||
      [customer.first_name, customer.last_name].filter(Boolean).join(' ').trim() ||
      null,
    email: customer.email ?? null,
    phone: customer.phone ?? null,
    company: customer.company ?? null,
    tags: firstTagList(
      customer.matched_tags,
      customer.tags,
      customer.lock_tags,
      customer.matching_tags,
      customer.access_tags,
      customer.customer_tags,
    ),
    created_at: customer.created_at ?? null,
  }))

/** One tag list read leniently: words, `{ tag }` objects or one comma-separated text. */
function readTagList(value: unknown): string[] {
  const words = Array.isArray(value)
    ? value.map((item) =>
        typeof item === 'string'
          ? item
          : item && typeof item === 'object' && 'tag' in item
            ? String((item as { tag: unknown }).tag ?? '')
            : '',
      )
    : typeof value === 'string'
      ? value.split(',')
      : []
  const seen = new Set<string>()
  return words
    .map((word) => word.trim())
    .filter((word) => {
      const key = word.toLowerCase()
      if (!word || seen.has(key)) return false
      seen.add(key)
      return true
    })
}

/** The first of these fields that carries any tag. */
function firstTagList(...values: unknown[]): string[] {
  for (const value of values) {
    const tags = readTagList(value)
    if (tags.length > 0) return tags
  }
  return []
}

const lockCustomersResponseSchema = z
  .object({
    message: z.string().nullish(),
    customers: z.array(lockCustomerSchema).nullish(),
    items: z.array(lockCustomerSchema).nullish(),
    /** The lock's tags, each with `locked_products`: how many locked products share it. */
    tags: z.array(lockCustomerTagSchema).nullish(),
    /** True for a login-only lock (every customer with an account can see the product). */
    login_only: z.boolean().nullish(),
    page: z.coerce.number().nullish(),
    page_size: z.coerce.number().nullish(),
    total: z.coerce.number().nullish(),
    total_pages: z.coerce.number().nullish(),
    has_next: z.boolean().nullish(),
  })
  .transform((answer) => {
    const customers = answer.customers ?? answer.items ?? []
    const pageSize = answer.page_size ?? Math.max(customers.length, 1)
    const total = answer.total ?? customers.length
    return {
      message: answer.message ?? null,
      customers,
      tags: (answer.tags ?? []).map((tag) => ({
        tag: tag.tag,
        label: tag.label ?? null,
        locked_products: tag.locked_products ?? null,
      })),
      login_only: answer.login_only ?? false,
      page: answer.page ?? 1,
      page_size: pageSize,
      total,
      total_pages: answer.total_pages ?? Math.max(Math.ceil(total / pageSize), 1),
      has_next: answer.has_next ?? false,
    }
  })

export type LockCustomer = z.infer<typeof lockCustomerSchema>
export type LockCustomersResponse = z.infer<typeof lockCustomersResponseSchema>
export type LockCustomerTag = LockCustomersResponse['tags'][number]

export const LOCK_CUSTOMER_SORTS = ['name', 'email', 'newest'] as const
export type LockCustomerSort = (typeof LOCK_CUSTOMER_SORTS)[number]

/** Query parameters of `GET /access/locks/{product}/customers`. `shop` is required. */
export interface LockCustomersParams {
  shop: string
  /** Name, email or company contains this text (≤ 200). */
  search?: string
  /** Only customers holding this one of the lock's tags. */
  tag?: string
  sort?: LockCustomerSort
  page?: number
  /** 1–200 (the API's default is 50). */
  page_size?: number
}

/**
 * The body of `PUT /access/locks/{product}/customers`: customers (emails, CRM ids or Shopify ids)
 * to give access to and/or to take it from. `tag` is only needed to add when the lock has several
 * tags; removing takes away every lock tag of this product the customer holds. Tags are shared:
 * the change applies to every locked product that uses them.
 */
export interface LockCustomersBody {
  shop: string
  add?: string[]
  remove?: string[]
  tag?: string
}

const lockCustomersWriteSchema = z
  .object({
    message: z.string().nullish(),
    tags: z.array(lockCustomerTagSchema).nullish(),
    result: z.object({ tags: z.array(lockCustomerTagSchema).nullish() }).nullish(),
  })
  .transform((answer) => ({
    message: answer.message ?? 'Saved.',
    tags: (answer.tags ?? answer.result?.tags ?? []).map((tag) => ({
      tag: tag.tag,
      label: tag.label ?? null,
      locked_products: tag.locked_products ?? null,
    })),
  }))

/** A tag change that only adds tags to products (no customers, nothing removed). */
function addsKeysToProductsOnly(body: AccessTagsUpdateBody): boolean {
  return (
    (body.products?.length ?? 0) > 0 &&
    (body.customers?.length ?? 0) === 0 &&
    (body.tags_add?.length ?? 0) > 0 &&
    (body.tags_remove?.length ?? 0) === 0
  )
}

function toAccessWriteResult(data: unknown): AccessWriteResult {
  const parsed = accessWriteResponseSchema.parse(data)
  return {
    message: parsed.message ?? 'Saved.',
    createdLocks: parsed.result?.created_locks ?? 0,
    removedLocks: parsed.result?.removed_locks ?? 0,
    queued: parsed.result?.queued ?? 0,
  }
}

export type Shop = z.infer<typeof shopSchema>
export type AuthUser = z.infer<typeof authUserSchema>
export type OtpRequestResponse = z.infer<typeof otpRequestResponseSchema>
export type LoginResponse = z.infer<typeof loginResponseSchema>
export type SwitchedBy = z.infer<typeof switchedBySchema>
export type MeResponse = z.infer<typeof meResponseSchema>

// ---------------------------------------------------------------------------
// Requests
// ---------------------------------------------------------------------------

/**
 * Reads an answer whose exact fields the API's description does not give (the inventory ones and
 * the lock customers). When it is not in the expected form the message says which part
 * (`items.0.locations.0.available`), instead of the generic "Something went wrong" — the quickest
 * way to see what the real answer looks like.
 */
function readAnswer<T>(schema: z.ZodType<T>, data: unknown, what: string): T {
  const parsed = schema.safeParse(data)
  if (parsed.success) return parsed.data
  throw new ApiError(
    `The ${what} answer was not in the expected form${schemaDetail(parsed.error.issues[0])}.`,
  )
}

/** One of a return's buttons: one `POST`, never retried. */
async function returnButton(path: string, body: object): Promise<ReturnWriteResult> {
  const data = await apiClient.post<unknown>(path, body, {
    timeout: RETURN_WRITE_TIMEOUT_MS,
  })
  return readReturnWrite(data)
}

/** The write answers: `result.adjustments[]`, plus the backend's own `message` when it sent one. */
function readStockWrite(data: unknown): StockWriteResult {
  const result = readAnswer(stockWriteResponseSchema, data, 'stock change')
  const message =
    typeof data === 'object' && data !== null && 'message' in data
      ? String((data as { message: unknown }).message ?? '')
      : ''
  return message ? { ...result, message } : result
}

/**
 * Asks for an export and returns the file's text. The body is a file, not JSON: anything else
 * (a JSON error with a 200, an empty answer) is refused with a readable message instead of
 * being saved as a broken download. Failures with a status already arrive as an `ApiError`
 * carrying the backend's message.
 */
async function readCsvFile(
  path: string,
  params: object,
  signal?: AbortSignal,
): Promise<string> {
  const data = await apiClient.get<unknown>(path, {
    params,
    signal,
    timeout: PRODUCT_EXPORT_TIMEOUT_MS,
    headers: { Accept: 'text/csv, application/json;q=0.5' },
  })
  if (typeof data === 'string' && data.trim() !== '') return data
  const message =
    typeof data === 'object' && data !== null && 'message' in data
      ? String((data as { message: unknown }).message)
      : ''
  throw new ApiError(
    message || 'The server did not send a file. Nothing was downloaded.',
    {},
  )
}

/** The server's report file: its bytes, the name it gave it and how many products it lists. */
export interface SalesExportFile {
  blob: Blob
  /** '' when the answer names none. */
  filename: string
  total: number | null
}

/** The file name of a `Content-Disposition` header, without any folder in it. */
export function dispositionFilename(header: string): string {
  const encoded = /filename\*\s*=\s*UTF-8''([^;]+)/i.exec(header)?.[1]
  let name = /filename\s*=\s*"?([^";]+)"?/i.exec(header)?.[1] ?? ''
  if (encoded) {
    try {
      name = decodeURIComponent(encoded)
    } catch {
      // A badly encoded name: the plain one, if there was one, is used.
    }
  }
  return name.replace(/[\\/:*?"<>|]+/g, '_').trim()
}

/** Keeps the CSRF token a sign-in answered with (in memory only) and passes the answer on. */
function keepCsrfToken(login: LoginResponse): LoginResponse {
  setCsrfToken(login.csrf_token ?? null)
  return login
}

/**
 * A search for an order **number** that the list finds nothing for is looked up directly
 * (`GET /orders/{number}`), which takes the number as it is. If that order exists it is the one
 * result (with its own figures as the totals). It only runs for a plain number (`18063` or
 * `#18063`) on page 1 when nothing else but the store and the dates narrows the list — a status,
 * tag, gateway, source, cancelled or total filter would exclude orders this lookup doesn't know
 * about — and any failure leaves the empty list as it was.
 */
async function findByNumber(
  params: OrderListParams,
  empty: OrderListResponse,
): Promise<OrderListResponse | null> {
  const match = /^#?\s*(\d{3,12})$/.exec(params.search?.trim() ?? '')
  if (!match || (params.page ?? 1) !== 1) return null
  const narrowed =
    params.order_status ||
    params.financial_status ||
    params.fulfillment_status ||
    params.customer_id ||
    params.product_id ||
    params.tag ||
    params.gateway ||
    params.source ||
    params.cancelled !== undefined ||
    params.min_total !== undefined ||
    params.max_total !== undefined
  if (narrowed) return null
  try {
    const order = await api.orders.details(match[1], params.shop)
    // Inside the dates asked for, if any (an order outside them is not a match).
    const created = Date.parse(order.shopify_created_at ?? '')
    const from = params.from ? Date.parse(params.from) : Number.NaN
    const to = params.to ? Date.parse(params.to) : Number.NaN
    if (!Number.isNaN(created)) {
      if (!Number.isNaN(from) && created < from) return null
      if (!Number.isNaN(to) && created > to) return null
    }
    return {
      ...empty,
      items: [order],
      total: 1,
      total_pages: 1,
      has_next: false,
      page: 1,
      totals: {
        orders: 1,
        total_price: order.total_price,
        total_refunded: order.total_refunded,
        net_payment: order.net_payment,
      },
    }
  } catch {
    return null
  }
}

export const api = {
  orders: {
    /** One page of the order's change history, newest first — filtered and paged by the server. */
    async activity(
      id: string,
      params: OrderActivityParams,
    ): Promise<OrderActivityResponse> {
      const data = await apiClient.get(ENDPOINTS.orders.activity(id), { params })
      return productActivityResponseSchema.parse(data)
    },

    /** The cards' figures for the orders matching `params` (`GET /orders/summary`). */
    async summary(params: OrderSummaryParams): Promise<OrderSummary> {
      const data = await apiClient.get(ENDPOINTS.orders.summary, { params })
      return readOrderSummary(data)
    },

    /** The sales channels of the orders in these dates and store, for the Channel filter. */
    async channels(params: OrderChannelParams): Promise<OrderChannel[]> {
      const data = await apiClient.get(ENDPOINTS.orders.channels, { params })
      return orderChannelsResponseSchema.parse(data).channels
    },

    /** One page of orders, filtered/sorted server-side. Needs a signed-in session. */
    async list(params: OrderListParams): Promise<OrderListResponse> {
      const data = await apiClient.get(ENDPOINTS.orders.list, { params })
      const list = orderListResponseSchema.parse(data)
      return list.total === 0 ? ((await findByNumber(params, list)) ?? list) : list
    },

    /**
     * Everything about one order. `include_raw` is always sent: the API's own default
     * returns Shopify's large original payload, which the page never shows.
     */
    async details(ref: string, shop?: string | null): Promise<OrderDetail> {
      const data = await apiClient.get(ENDPOINTS.orders.detail(ref), {
        params: { include_raw: false, ...(shop ? { shop } : {}) },
      })
      return orderDetailResponseSchema.parse(data)
    },

    /**
     * Creates an order in the store (`POST /orders`): Shopify makes it, and it is then read back
     * into the CRM. The answer is read leniently (`readOrderCreate`). Never retried — a repeat
     * would make the order twice.
     */
    async create(body: OrderCreateBody): Promise<OrderCreateResult> {
      const data = await apiClient.post<unknown>(ENDPOINTS.orders.list, body)
      return readOrderCreate(data)
    },

    /** The orders matching `params` as the text of a Shopify-format CSV file (`GET /orders/export`). */
    async export(params: OrderExportParams, signal?: AbortSignal): Promise<string> {
      return readCsvFile(ENDPOINTS.orders.export, params, signal)
    },

    /**
     * Updates an order in the store (`PATCH /orders/{ref}?preview=false&shop=`). `preview` is
     * always false: the change is really made. Only the answer's `message` is read — its shape
     * isn't documented, and the page reads the order again afterwards. Never retried: a repeat
     * could add a product twice.
     */
    async update(
      ref: string,
      body: OrderUpdateBody,
      shop: string | null,
    ): Promise<OrderUpdateAnswer> {
      const data = await apiClient.patch<unknown>(ENDPOINTS.orders.detail(ref), body, {
        params: { preview: false, ...(shop ? { shop } : {}) },
      })
      return readOrderUpdate(data)
    },
  },
  customers: {
    /** One page of the customer's change history, newest first — filtered and paged by the server. */
    async activity(
      id: string,
      params: CustomerHistoryParams,
    ): Promise<CustomerHistoryResponse> {
      const data = await apiClient.get(ENDPOINTS.customers.activity(id), { params })
      return productActivityResponseSchema.parse(data)
    },

    /** One page of customers, filtered/sorted server-side. Needs a signed-in session. */
    async list(params: CustomerListParams): Promise<CustomerListResponse> {
      const data = await apiClient.get(ENDPOINTS.customers.list, { params })
      return customerListResponseSchema.parse(data)
    },

    /**
     * Everything about one customer. `includeRaw` also returns Shopify's
     * original payload (large) — leave it off unless it's going to be shown.
     */
    /**
     * Deletes a customer in the store AND the CRM — permanent. Shopify only allows it
     * for a customer without orders (the backend then answers with its reason).
     * `ref` is the customer's UUID, Shopify id or email; `shop` the store key. Never
     * retried automatically.
     */
    async remove(ref: string, shop?: string | null): Promise<{ message: string }> {
      const data = await apiClient.delete(ENDPOINTS.customers.detail(ref), {
        params: shop ? { shop } : undefined,
      })
      const parsed = customerDeleteAnswerSchema.safeParse(data)
      return { message: parsed.success ? (parsed.data.message ?? '') : '' }
    },

    /**
     * Makes a customer in Shopify and the CRM (`POST /customers`) — see `CustomerCreateBody`.
     * Never retried automatically (a repeat would make the customer twice).
     */
    async create(body: CustomerCreateBody): Promise<CustomerCreateResult> {
      const data = await apiClient.post(ENDPOINTS.customers.list, body)
      const answer = customerCreateAnswerSchema.safeParse(data)
      const message = answer.success ? (answer.data.message ?? '') : ''
      const warnings = answer.success ? (answer.data.result?.warnings ?? []) : []
      const candidates = answer.success
        ? [answer.data.result?.customer, answer.data.customer]
        : []
      for (const candidate of candidates) {
        const found = customerCreatedSchema.safeParse(candidate)
        if (found.success) {
          const customer = found.data
          const name =
            customer.full_name?.trim() ||
            [customer.first_name, customer.last_name].filter(Boolean).join(' ')
          return {
            message,
            id: customer.id,
            email: customer.email ?? null,
            name,
            warnings,
          }
        }
      }
      return { message, id: null, email: null, name: '', warnings }
    },

    /**
     * Changes a customer (`PUT /customers/{ref}?shop=`) — see `CustomerUpdateBody`. Returns the
     * backend's message and, when the answer has it, the customer as read back from Shopify.
     * Never retried automatically (a repeat could write twice).
     */
    async update(
      ref: string,
      body: CustomerUpdateBody,
      shop?: string | null,
    ): Promise<{ message: string; customer: CustomerDetail | null }> {
      const data = await apiClient.put(ENDPOINTS.customers.detail(ref), body, {
        params: shop ? { shop } : undefined,
      })
      const parsed = customerUpdateAnswerSchema.safeParse(data)
      if (!parsed.success) return { message: '', customer: null }
      const candidates = [parsed.data.customer, parsed.data.result, data]
      for (const candidate of candidates) {
        const found = customerDetailSchema.safeParse(candidate)
        if (found.success) {
          return { message: parsed.data.message ?? '', customer: found.data }
        }
      }
      return { message: parsed.data.message ?? '', customer: null }
    },

    /**
     * Sets or resets the customer's website password (`PUT /customers/{ref}/password?shop=`) —
     * see `CustomerPasswordBody`. The password goes only in the body, never in the address.
     * Never retried automatically.
     */
    async setPassword(
      ref: string,
      body: CustomerPasswordBody,
      shop?: string | null,
    ): Promise<CustomerPasswordResult> {
      const query = shop ? { shop } : undefined
      const data = await apiClient.put(ENDPOINTS.customers.password(ref), body, {
        params: query,
      })
      const parsed = customerPasswordAnswerSchema.safeParse(data)
      if (!parsed.success) {
        return { message: '', detail: '', accountState: null, email: null }
      }
      return {
        message: parsed.data.message?.trim() ?? '',
        detail: parsed.data.result?.message?.trim() ?? '',
        accountState: parsed.data.result?.account_state ?? null,
        email: parsed.data.result?.email ?? null,
      }
    },

    async details(ref: string, includeRaw = false): Promise<CustomerDetail> {
      const data = await apiClient.get(ENDPOINTS.customers.detail(ref), {
        params: { include_raw: includeRaw },
      })
      return customerDetailResponseSchema.parse(data).customer
    },

    /** The customers matching `params` as the text of a CSV file (`GET /customers/export`). */
    async export(params: CustomerExportParams, signal?: AbortSignal): Promise<string> {
      return readCsvFile(ENDPOINTS.customers.export, params, signal)
    },

    /**
     * Sends a customers CSV (`POST /customer/import`), as `products.import` does for products:
     * multipart `file`, `shop`, `dry_run`, `create_new`, `update_existing`. With `dryRun` the
     * file is only checked. Never retried — a repeat could import everything twice. The answer
     * is read leniently (`readImportPlan`).
     */
    async import(file: File, options: ProductImportOptions): Promise<ProductImportPlan> {
      const data = await apiClient.post<unknown>(
        ENDPOINTS.customers.import,
        buildImportForm(file, options),
        { timeout: PRODUCT_IMPORT_TIMEOUT_MS },
      )
      return readImportPlan(data)
    },

    /** How a started import is going (`GET /customer/import/{import_id}`), read leniently. */
    async importStatus(importId: string): Promise<ProductImportProgress> {
      const data = await apiClient.get<unknown>(
        ENDPOINTS.customers.importStatus(importId),
      )
      return readImportProgress(data)
    },
  },

  /**
   * Returns and refunds (`lib/api/returns.ts` has the types and readers). The CRM is a remote
   * control for Shopify: each change is one Shopify call and then a re-read. **No change is ever
   * retried.** `order` is the order's CRM id (or its number, with `shop`).
   */
  returns: {
    async list(params: ReturnListParams): Promise<ReturnListResult> {
      const data = await apiClient.get<unknown>(ENDPOINTS.returns.list, { params })
      return readReturnList(data, {
        page: params.page ?? 1,
        pageSize: params.page_size ?? 25,
      })
    },

    async detail(ref: string): Promise<ReturnRecord> {
      return readReturn(await apiClient.get<unknown>(ENDPOINTS.returns.detail(ref)))
    },

    /** The order's returns. `refresh` makes the backend read Shopify again first (a few seconds). */
    async forOrder(
      order: string,
      shop: string | null,
      refresh = false,
    ): Promise<ReturnRecord[]> {
      const data = await apiClient.get<unknown>(ENDPOINTS.orders.returns(order), {
        params: { ...(shop ? { shop } : {}), ...(refresh ? { refresh: true } : {}) },
        ...(refresh ? { timeout: RETURN_ASK_TIMEOUT_MS } : {}),
      })
      return readOrderReturns(data)
    },

    async returnable(order: string, shop: string | null): Promise<Returnable> {
      const data = await apiClient.get<unknown>(ENDPOINTS.orders.returnable(order), {
        params: shop ? { shop } : {},
        timeout: RETURN_ASK_TIMEOUT_MS,
      })
      return readReturnable(data)
    },

    async calculateReturn(
      order: string,
      shop: string | null,
      body: ReturnCreateBody,
    ): Promise<Calculation> {
      const data = await apiClient.post<unknown>(
        ENDPOINTS.orders.returnsCalculate(order),
        body,
        { params: shop ? { shop } : {}, timeout: RETURN_ASK_TIMEOUT_MS },
      )
      return readCalculation(data)
    },

    async create(
      order: string,
      shop: string | null,
      body: ReturnCreateBody,
    ): Promise<ReturnWriteResult> {
      const data = await apiClient.post<unknown>(ENDPOINTS.orders.returns(order), body, {
        params: shop ? { shop } : {},
        timeout: RETURN_WRITE_TIMEOUT_MS,
      })
      return readReturnWrite(data)
    },

    async approve(ref: string, notifyCustomer: boolean): Promise<ReturnWriteResult> {
      return returnButton(ENDPOINTS.returns.action(ref, 'approve'), {
        notify_customer: notifyCustomer,
      })
    },

    async decline(ref: string, body: ReturnDeclineBody): Promise<ReturnWriteResult> {
      return returnButton(ENDPOINTS.returns.action(ref, 'decline'), body)
    },

    async addLabel(ref: string, body: ReturnLabelBody): Promise<ReturnWriteResult> {
      return returnButton(ENDPOINTS.returns.action(ref, 'label'), body)
    },

    async restock(ref: string, lines: ReturnLineAction[]): Promise<ReturnWriteResult> {
      return returnButton(ENDPOINTS.returns.action(ref, 'restock'), { lines })
    },

    async calculateProcess(ref: string, body: ReturnProcessBody): Promise<Calculation> {
      const data = await apiClient.post<unknown>(
        ENDPOINTS.returns.processCalculate(ref),
        body,
        { timeout: RETURN_ASK_TIMEOUT_MS },
      )
      return readCalculation(data)
    },

    /** Restock and refund. **Moves money.** */
    async process(ref: string, body: ReturnProcessBody): Promise<ReturnWriteResult> {
      return returnButton(ENDPOINTS.returns.action(ref, 'process'), body)
    },

    async cancel(ref: string): Promise<ReturnWriteResult> {
      return returnButton(ENDPOINTS.returns.action(ref, 'cancel'), {})
    },

    async close(ref: string): Promise<ReturnWriteResult> {
      return returnButton(ENDPOINTS.returns.action(ref, 'close'), {})
    },

    async reopen(ref: string): Promise<ReturnWriteResult> {
      return returnButton(ENDPOINTS.returns.action(ref, 'reopen'), {})
    },

    async calculateRefund(
      order: string,
      shop: string | null,
      body: RefundBody,
    ): Promise<Calculation> {
      const data = await apiClient.post<unknown>(
        ENDPOINTS.orders.refundsCalculate(order),
        body,
        { params: shop ? { shop } : {}, timeout: RETURN_ASK_TIMEOUT_MS },
      )
      return readCalculation(data)
    },

    /** A refund without a return. **Moves money**: `idempotencyKey` is a new value per click. */
    async refund(
      order: string,
      shop: string | null,
      body: RefundBody,
      idempotencyKey: string,
    ): Promise<ReturnWriteResult> {
      const data = await apiClient.post<unknown>(ENDPOINTS.orders.refunds(order), body, {
        params: shop ? { shop } : {},
        headers: { 'Idempotency-Key': idempotencyKey },
        timeout: RETURN_WRITE_TIMEOUT_MS,
      })
      return readReturnWrite(data)
    },
  },

  access: {
    /** One page of the locked products of a store. */
    async locks(params: AccessLockListParams): Promise<AccessLockListResponse> {
      const data = await apiClient.get(ENDPOINTS.access.locks, { params })
      return accessLockListResponseSchema.parse(data)
    },

    /** Locks products, gives customers the tags and sets the options, in one call. Never retried. */
    async lock(body: AccessLockBody): Promise<AccessWriteResult> {
      const data = await apiClient.post(ENDPOINTS.access.locks, body)
      return toAccessWriteResult(data)
    },

    /** One page of the tags on products and customers (lock tags first). */
    async tags(params: AccessTagListParams): Promise<AccessTagListResponse> {
      const data = await apiClient.get(ENDPOINTS.access.tags, { params })
      return accessTagListResponseSchema.parse(data)
    },

    /**
     * Adds and/or removes tags on products and customers. Never retried — with one exception: when
     * the server answers **405 Method Not Allowed** (it does not take `PUT` on this address) it did
     * nothing, so the same change is offered the other ways in, in turn: `PATCH` on the same
     * address, then — for keys that are only being *added to products* — `POST /access/locks` with
     * the products and the tags (the call that locks products and adds their tags, which Add lock
     * uses). Removing a key, or giving a customer one, has no other documented call: when `PATCH`
     * is refused too, the 405 is shown as it is.
     */
    async updateTags(body: AccessTagsUpdateBody): Promise<AccessWriteResult> {
      const refused = (error: unknown) =>
        error instanceof ApiError && error.status === 405
      try {
        return toAccessWriteResult(await apiClient.put(ENDPOINTS.access.tags, body))
      } catch (putError) {
        if (!refused(putError)) throw putError
        try {
          return toAccessWriteResult(await apiClient.patch(ENDPOINTS.access.tags, body))
        } catch (patchError) {
          if (!refused(patchError) || !addsKeysToProductsOnly(body)) throw patchError
          const data = await apiClient.post(ENDPOINTS.access.locks, {
            shop: body.shop,
            products: body.products,
            tags: body.tags_add,
          } satisfies AccessLockBody)
          return toAccessWriteResult(data)
        }
      }
    },

    /** One page of the customers who can see a locked product, with the lock's tags and how many products share each. */
    async lockCustomers(
      product: string,
      params: LockCustomersParams,
    ): Promise<LockCustomersResponse> {
      const data = await apiClient.get(ENDPOINTS.access.lockCustomers(product), {
        params,
      })
      return readAnswer(lockCustomersResponseSchema, data, 'lock customers')
    },

    /**
     * `DELETE /access/locks/{product}?shop=`: takes the lock off one product (it is then visible
     * to everyone again). The answer is read only for its message. Never retried.
     */
    async removeLock(product: string, shop: string): Promise<AccessWriteResult> {
      const data = await apiClient.delete(ENDPOINTS.access.lock(product), {
        params: { shop },
      })
      return toAccessWriteResult(data)
    },

    /** `PUT /access/customers/tags`: adds and/or removes tags on customers. Never retried. */
    async customerTags(body: AccessCustomerTagsBody): Promise<AccessWriteResult> {
      const data = await apiClient.put(ENDPOINTS.access.customerTags, body)
      return toAccessWriteResult(data)
    },

    /** Gives and/or takes customers' access to one locked product. Never retried. */
    async setLockCustomers(
      product: string,
      body: LockCustomersBody,
    ): Promise<{ message: string; tags: LockCustomerTag[] }> {
      const data = await apiClient.put(ENDPOINTS.access.lockCustomers(product), body)
      return readAnswer(lockCustomersWriteSchema, data, 'lock customers change')
    },
  },

  collections: {
    /**
     * Puts recorded CRM changes of a collection back in Shopify (`POST /collections/{id}/activity/revise`),
     * 1–100 lines. Done in Shopify straight away: no pending state. `skipped` lists the lines that could
     * not be put back, each with a reason. 409 / 404 / 422 carry the backend's message. Never retried.
     */
    async reviseActivity(
      id: string,
      activityIds: (string | number)[],
      shop?: string,
    ): Promise<ProductReviseResult> {
      const data = await apiClient.post<unknown>(
        ENDPOINTS.collections.reviseActivity(id),
        { activity_ids: activityIds },
        { params: shop ? { shop } : undefined },
      )
      return readProductRevise(data)
    },

    /** One page of the collection's change history, newest first — filtered and paged by the server. */
    async activity(
      id: string,
      params: CollectionActivityParams,
    ): Promise<CollectionActivityResponse> {
      const data = await apiClient.get(ENDPOINTS.collections.activity(id), { params })
      return productActivityResponseSchema.parse(data)
    },

    /** One page of collections, searched/sorted server-side. */
    async list(params: CollectionListParams): Promise<CollectionListResponse> {
      const data = await apiClient.get(ENDPOINTS.collections.list, { params })
      return collectionListResponseSchema.parse(data)
    },

    /**
     * One collection with **one page** of its products (`products` + `products_page`); `id` is its
     * CRM UUID, Shopify id or handle.
     */
    async detail(
      id: string,
      params: CollectionProductsParams = {},
    ): Promise<CollectionDetail> {
      const data = await apiClient.get(ENDPOINTS.collections.detail(id), { params })
      return collectionDetailResponseSchema.parse(data).collection
    },

    /** One page of a collection's products (lighter than the details call). */
    async products(
      id: string,
      params: CollectionProductsParams = {},
    ): Promise<CollectionProductsResponse> {
      const data = await apiClient.get(ENDPOINTS.collections.products(id), { params })
      return readCollectionProducts(data, params)
    },

    /**
     * Moves products in the collection's order, in Shopify and the CRM (≤ 250 moves, applied in
     * the order sent). Only a Manual collection is reordered: `switch_to_manual: false` makes the
     * backend refuse any other (409) instead of switching it. Answers the collection with the
     * asked page in its new order. Never retried.
     */
    async reorder(
      id: string,
      moves: CollectionProductMove[],
      params: { page: number; page_size: number; shop?: string },
    ): Promise<CollectionCreateResult> {
      const data = await apiClient.post(
        ENDPOINTS.collections.reorder(id),
        { moves, switch_to_manual: false },
        { params },
      )
      const parsed = collectionWriteResponseSchema.parse(data)
      return { message: parsed.message ?? 'Order saved.', collection: parsed.collection }
    },

    /** The metafields collections have in the store (`refresh` reads Shopify again, else kept 10 minutes). */
    async metafieldDefinitions(
      shop: string,
      refresh = false,
    ): Promise<MetafieldDefinition[]> {
      const data = await apiClient.get(ENDPOINTS.collections.metafieldDefinitions, {
        params: { ...(shop ? { shop } : {}), ...(refresh ? { refresh: true } : {}) },
      })
      return readMetafieldDefinitions(data)
    },

    /** Adds a metafield to collections in Shopify ("Add definition"); answers the new one and the backend's message. */
    async createMetafieldDefinition(body: MetafieldDefinitionBody) {
      const data = await apiClient.post(
        ENDPOINTS.collections.metafieldDefinitions,
        body,
        {
          params: { shop: body.shop },
        },
      )
      return readCreatedDefinition(data)
    },

    /** The entries a reference metafield can pick, a page at a time (`after` = the last page's cursor). */
    async metaobjects(params: MetaobjectParams): Promise<MetaobjectPage> {
      const data = await apiClient.get(ENDPOINTS.collections.metaobjects, { params })
      return readMetaobjects(data)
    },

    /** The products that match a set of conditions, before the collection exists (see `previewRules`). */
    async previewRules(body: CollectionRulePreviewBody): Promise<CollectionRulePreview> {
      const data = await apiClient.post(ENDPOINTS.collections.previewRules, body)
      return collectionRulePreviewSchema.parse(data)
    },

    /** The choices of a smart collection's conditions form. */
    async ruleOptions(): Promise<CollectionRuleOptions> {
      const data = await apiClient.get(ENDPOINTS.collections.ruleOptions)
      return collectionRuleOptionsSchema.parse(data).options
    },

    /** Changes a collection in Shopify, then in the CRM — only the fields sent. Never retried. */
    async update(
      id: string,
      body: CollectionUpdateBody,
      shop?: string | null,
    ): Promise<CollectionCreateResult> {
      const data = await apiClient.put(ENDPOINTS.collections.detail(id), body, {
        params: shop ? { shop } : undefined,
      })
      const parsed = collectionWriteResponseSchema.parse(data)
      return {
        message: parsed.message ?? 'Collection updated.',
        collection: parsed.collection,
      }
    },

    /** Re-reads a collection and all its products from Shopify (Shopify is not changed). */
    async refresh(id: string, shop?: string | null): Promise<CollectionCreateResult> {
      const data = await apiClient.post(ENDPOINTS.collections.refresh(id), undefined, {
        params: shop ? { shop } : undefined,
      })
      const parsed = collectionWriteResponseSchema.parse(data)
      return {
        message: parsed.message ?? 'Collection refreshed from Shopify.',
        collection: parsed.collection,
      }
    },

    /** What deleting this collection would affect (see `ENDPOINTS.collections.deleteCheck`). */
    async deleteCheck(id: string, shop?: string | null): Promise<CollectionDeleteCheck> {
      const data = await apiClient.get(ENDPOINTS.collections.deleteCheck(id), {
        params: shop ? { shop } : undefined,
      })
      return readCollectionDeleteCheck(data)
    },

    /**
     * `DELETE /collections/{ref}?force=&shop=`: deletes the collection in Shopify, then in the CRM.
     * The products are **not** deleted — they are only taken out of it. `force` is sent as asked
     * (`true` only for a collection marked "Do not delete", which the API otherwise refuses with
     * 409). Can't be undone; never retried.
     */
    async remove(
      id: string,
      options: { shop?: string | null; force: boolean },
    ): Promise<CollectionDeleteResult> {
      const data = await apiClient.delete(ENDPOINTS.collections.detail(id), {
        params: {
          force: options.force,
          ...(options.shop ? { shop: options.shop } : {}),
        },
      })
      const parsed = collectionDeleteResponseSchema.parse(data)
      const deleted = parsed.deleted
      return {
        message: parsed.message?.trim() || 'Collection deleted.',
        id: deleted?.id ?? null,
        handle: deleted?.handle ?? null,
        title: deleted?.title ?? null,
        productsUnlinked: deleted?.products_unlinked ?? null,
        alreadyGoneInShopify: deleted?.already_gone_in_shopify ?? false,
      }
    },

    /** Makes a collection in the store: manual (products) or smart (rules). Never retried. */
    async create(body: CollectionCreateBody): Promise<CollectionCreateResult> {
      const data = await apiClient.post(ENDPOINTS.collections.create, body)
      const parsed = collectionCreateResponseSchema.parse(data)
      return {
        message: parsed.message ?? `Collection '${parsed.collection.title}' created.`,
        collection: parsed.collection,
      }
    },
  },

  inventory: {
    /**
     * The Shopify locations a store keeps stock at — read from the stock list
     * (one row is enough; only its `locations` are used).
     */
    async locations(shop?: string | null): Promise<StockLocation[]> {
      const data = await apiClient.get(ENDPOINTS.inventory.list, {
        params: { page_size: 1, ...(shop ? { shop } : {}) },
      })
      return stockLocationsResponseSchema.parse(data).locations
    },

    /**
     * Checks a store's stock against Shopify now (`POST /inventory/sync?dry_run=&shop=`) and answers with the
     * counts. Nothing is changed in Shopify; with `dryRun` (the API's default) nothing is saved in the CRM
     * either. Only one sync runs at a time — the backend answers 409 and its message is shown. Never retried.
     */
    async sync(options: InventorySyncOptions = {}): Promise<InventorySyncAnswer> {
      const { shop, dryRun = true } = options
      const data = await apiClient.post<unknown>(ENDPOINTS.inventory.sync, undefined, {
        params: { dry_run: dryRun, ...(shop ? { shop } : {}) },
        timeout: INVENTORY_SYNC_TIMEOUT_MS,
      })
      return readInventorySync(data)
    },

    /** What a stock change offers (reasons, quantities, modes) — asked for when a stock-change box opens. */
    async reasons(): Promise<StockChangeOptions> {
      const data = await apiClient.get(ENDPOINTS.inventory.reasons)
      return readAnswer(stockChangeOptionsSchema, data, 'stock change options')
    },

    /** Page 1: the stock list, with its `totals` and the `locations` for the dropdown. */
    async list(params: InventoryListParams): Promise<InventoryListResponse> {
      const data = await apiClient.get(ENDPOINTS.inventory.list, { params })
      return readAnswer(inventoryListResponseSchema, data, 'inventory list')
    },

    /** Page 2: one variant with its stock at every location. */
    async detail(ref: string): Promise<InventoryVariant> {
      const data = await apiClient.get(ENDPOINTS.inventory.detail(ref))
      return readAnswer(inventoryVariantResponseSchema, data, 'variant stock').variant
    },

    /**
     * Page 3, "Set to": gives one or more quantities a new value at a location. The answer's
     * `adjustments[]` are `pending` until Shopify confirms (follow each with `adjustment`).
     * Never retried automatically — a repeat could be applied twice.
     */
    async set(ref: string, body: StockSetBody): Promise<StockWriteResult> {
      const data = await apiClient.put(ENDPOINTS.inventory.detail(ref), body)
      return readStockWrite(data)
    },

    /** Page 3, "Adjust by": adds or removes an amount. Never retried automatically. */
    async adjust(ref: string, body: StockAdjustBody): Promise<StockWriteResult> {
      const data = await apiClient.post(ENDPOINTS.inventory.adjust(ref), body, {
        refuseDuplicate: true,
      })
      return readStockWrite(data)
    },

    /** Page 4: the stock history (newest first), for everything or one variant / location / status. */
    async history(params: StockHistoryParams): Promise<StockHistoryResponse> {
      const data = await apiClient.get(ENDPOINTS.inventory.history, { params })
      return readAnswer(stockHistoryResponseSchema, data, 'stock history')
    },

    /** One stock change: `pending` until Shopify confirms it, then `synced`, or `error`. */
    async adjustment(id: string): Promise<StockAdjustment> {
      const data = await apiClient.get(ENDPOINTS.inventory.adjustment(id))
      return readAnswer(stockAdjustmentResponseSchema, data, 'stock change status')
    },
  },

  sync: {
    /**
     * Starts a products sync from Shopify (`POST /sync/products?shop=&days=`). It runs in the
     * background — follow it with `status`. `days` (1–365) brings in every product changed in
     * Shopify in that time (added when new, updated otherwise); without it every product of the
     * store is imported. Only one products sync runs at a time (409 otherwise — the backend's
     * message is shown). Only success matters here, so the answer is read leniently. Never retried.
     */
    async triggerProducts(
      options: ProductSyncOptions = {},
    ): Promise<{ message: string }> {
      const { shop, days } = options
      const data = await apiClient.post<unknown>(ENDPOINTS.sync.products, undefined, {
        params: {
          ...(shop ? { shop } : {}),
          ...(days ? { days } : {}),
        },
      })
      const message =
        typeof data === 'object' && data !== null && 'message' in data
          ? String((data as { message: unknown }).message ?? '')
          : ''
      return { message }
    },

    /**
     * Syncs the collections of a store from Shopify into the CRM (`POST /sync/collections?shop=&all_products=`).
     * Unlike the others it answers when it is done, with what it did per store. `all_products` is
     * always sent (`false` = only the changed collections' products). Never retried (a repeat would
     * start a second run).
     */
    async triggerCollections(
      options: CollectionSyncOptions = {},
    ): Promise<CollectionSyncAnswer> {
      const { shop, allProducts = false } = options
      const data = await apiClient.post<unknown>(ENDPOINTS.sync.collections, undefined, {
        params: { all_products: allProducts, ...(shop ? { shop } : {}) },
        timeout: COLLECTION_SYNC_TIMEOUT_MS,
      })
      const parsed = collectionSyncResponseSchema.safeParse(data)
      const body = parsed.success ? parsed.data : { message: null, result: null }
      const figure = (value: number | null | undefined) => value ?? 0
      return {
        message: body.message?.trim() ?? '',
        results: (body.result ?? []).map((item) => ({
          shop: item.shop ?? null,
          collections: figure(item.collections),
          updated: figure(item.updated),
          unchanged: figure(item.unchanged),
          removed: figure(item.removed),
          productLinks: figure(item.product_links),
          leftForNextSync: figure(item.left_for_next_sync),
          error: item.error?.trim() || null,
        })),
      }
    },

    /**
     * Starts a customers sync from Shopify (`POST /sync/customers?shop=&days=`; `shop` = its key,
     * empty means the backend's default store). `days` (1–365) brings in every customer whose
     * updated date in Shopify is within that time (added when new, updated otherwise); without it
     * every customer of the store is imported. It runs in the background — follow it with
     * `status` (`entity: 'customers'`); only one runs at a time (409, the backend's message is
     * shown). Only success matters, so the answer is read leniently: the backend's message when it
     * sent one. Never retried automatically.
     */
    async triggerCustomers(
      options: CustomerSyncOptions = {},
    ): Promise<{ message: string }> {
      const { shop, days } = options
      const data = await apiClient.post<unknown>(ENDPOINTS.sync.customers, undefined, {
        params: {
          ...(shop ? { shop } : {}),
          ...(days ? { days } : {}),
        },
      })
      const message =
        typeof data === 'object' && data !== null && 'message' in data
          ? String((data as { message: unknown }).message ?? '')
          : ''
      return { message }
    },

    /**
     * Starts the import of a store's orders (`POST /sync/orders`) — line items, payments,
     * refunds and fulfilments. It runs in the background — follow it with `status`
     * (`entity: 'orders'`). `mode=new` (the API's default) brings in what was created or changed
     * in Shopify since the newest order in the CRM; `mode=refresh` re-reads the last `days` days
     * and updates the orders already there. `days` is sent only with a refresh. Only success
     * matters, so the answer is read leniently. Never retried automatically.
     */
    async triggerOrders(options: OrderSyncOptions): Promise<{ message: string }> {
      const { mode, days, shop } = options
      const data = await apiClient.post<unknown>(ENDPOINTS.sync.orders, undefined, {
        params: {
          mode,
          ...(mode === 'refresh' && days !== undefined ? { days } : {}),
          ...(shop ? { shop } : {}),
        },
      })
      const message =
        typeof data === 'object' && data !== null && 'message' in data
          ? String((data as { message: unknown }).message ?? '')
          : ''
      return { message }
    },

    /** The most recent sync runs, newest first. */
    async status(options: {
      entity?: string
      limit?: number
      shop?: string | null
    }): Promise<SyncRun[]> {
      const { entity, limit = 10, shop } = options
      const data = await apiClient.get(ENDPOINTS.sync.status, {
        params: { limit, ...(entity ? { entity } : {}), ...(shop ? { shop } : {}) },
      })
      return syncRunListSchema.parse(data)
    },
  },

  products: {
    /** Sales totals, trend and the best / lowest / unsold products for a period. */
    /**
     * The sales report (`GET /products/sales/export`) for the dashboard's store and period. The
     * body is a file: a JSON or empty answer is refused rather than saved.
     */
    async salesExport(
      params: SalesExportParams,
      signal?: AbortSignal,
    ): Promise<SalesExportFile> {
      const file = await apiClient.getFile(ENDPOINTS.products.salesExport, {
        params,
        signal,
        timeout: PRODUCT_EXPORT_TIMEOUT_MS,
        headers: { Accept: 'text/csv, application/json;q=0.5' },
      })
      if (file.blob.size === 0 || file.blob.type.includes('json')) {
        throw new ApiError('The server did not send a file. Nothing was downloaded.', {})
      }
      const total = Number.parseInt(file.totalCount, 10)
      return {
        blob: file.blob,
        filename: dispositionFilename(file.disposition),
        total: Number.isNaN(total) ? null : total,
      }
    },
    async salesOverview(params: SalesOverviewParams): Promise<SalesOverview> {
      const data = await apiClient.get(ENDPOINTS.products.salesOverview, { params })
      return readSalesOverview(data)
    },

    /** One page of products, filtered/sorted server-side. Needs a signed-in session. */
    async list(params: ProductListParams): Promise<ProductListResponse> {
      const data = await apiClient.get(ENDPOINTS.products.list, { params })
      return productListResponseSchema.parse(data)
    },

    /**
     * The products matching `params` as the text of a Shopify-format CSV file. The body
     * is a file, not JSON: anything else (a JSON error with a 200, an empty answer) is
     * refused with a readable message instead of being saved as a broken download.
     * Failures with a status already arrive as an `ApiError` carrying the backend's message.
     */
    /**
     * Sends a Shopify-format CSV (`POST /products/import`, multipart: `file`, `shop`,
     * `dry_run`, `create_new`, `update_existing`). With `dryRun` the file is only checked and
     * nothing changes; without it the answer is the plan and the import carries on in the
     * background (its progress: `importStatus`). Rows with problems are skipped and reported.
     * Never retried — a repeat could import everything twice. The answer is read leniently
     * (`readImportPlan`): its exact fields aren't in the API's description.
     */
    async import(file: File, options: ProductImportOptions): Promise<ProductImportPlan> {
      const data = await apiClient.post<unknown>(
        ENDPOINTS.products.import,
        buildImportForm(file, options),
        { timeout: PRODUCT_IMPORT_TIMEOUT_MS },
      )
      return readImportPlan(data)
    },

    /** How a started import is going (`GET /products/import/{import_id}`), read leniently. */
    async importStatus(importId: string): Promise<ProductImportProgress> {
      const data = await apiClient.get<unknown>(ENDPOINTS.products.importStatus(importId))
      return readImportProgress(data)
    },

    async export(params: ProductExportParams, signal?: AbortSignal): Promise<string> {
      return readCsvFile(ENDPOINTS.products.export, params, signal)
    },

    /**
     * Everything about one product. `includeRaw` also returns Shopify's
     * original payload (large) — leave it off unless it's going to be shown.
     */
    async details(ref: string, includeRaw = false): Promise<ProductDetail> {
      const data = await apiClient.get(ENDPOINTS.products.detail(ref), {
        params: { include_raw: includeRaw },
      })
      return productDetailResponseSchema.parse(data).product
    },

    /**
     * Edits a product (any subset of fields). The change is saved in the CRM
     * at once; the push to the store follows right after the response — see
     * `syncHistory` for how it went. `shop` is the product's store key.
     */
    async update(
      id: string,
      body: ProductUpdateBody,
      shop?: string | null,
    ): Promise<ProductWriteResult> {
      const data = await apiClient.put(ENDPOINTS.products.update(id), body, {
        params: shop ? { shop } : undefined,
      })
      return productWriteResponseSchema.parse(data)
    },

    /**
     * Adds a custom field by name and value (`POST /products/{id}/custom-fields`): on the product,
     * or on one variant with `variant_id`. The backend picks the namespace, key and type, sets the
     * field up in Shopify when it is new, and answers like an edit with the updated `product`.
     * Never retried.
     */
    async addCustomField(
      id: string,
      body: CustomFieldBody,
      shop?: string | null,
    ): Promise<CustomFieldAnswer> {
      const data = await apiClient.post(ENDPOINTS.products.customFields(id), body, {
        params: shop ? { shop } : undefined,
      })
      return readCustomFieldAnswer(id, data)
    },

    /**
     * Deletes a product: `mode` `archive` (the backend's default, reversible — the product stays
     * as Archived) or `delete` (permanent in Shopify); left out, the backend's default applies.
     * The answer is the same as for an edit, and the change is pushed to the store right after.
     * Never retried automatically. `shop` is the product's store key.
     */
    async remove(
      id: string,
      shop?: string | null,
      mode?: ProductDeleteMode,
    ): Promise<ProductWriteResult> {
      const params = { ...(shop ? { shop } : {}), ...(mode ? { mode } : {}) }
      const data = await apiClient.delete(ENDPOINTS.products.remove(id), {
        params: Object.keys(params).length > 0 ? params : undefined,
      })
      return productWriteResponseSchema.parse(data)
    },

    /**
     * Creates a product with its options, variants, prices, opening stock, media,
     * collections and metafields. Shopify is the system of record for ids, so it
     * is created there first (1–3 seconds) and then read back into the CRM; the
     * answer carries the new product's id. Never retried automatically — a repeat
     * could create the product twice.
     */
    async create(body: ProductCreateBody): Promise<ProductCreateResult> {
      const data = await apiClient.post(ENDPOINTS.products.create, body)
      return productCreateResponseSchema.parse(data)
    },

    /**
     * Attaches images/videos to a product by public https URL (1–20 per call).
     * Shopify downloads each file to its CDN and the CRM stores only the CDN URL
     * it gets back, so the new attachments appear a little later; the answer says
     * "Media queued for Shopify". Never retried automatically.
     */
    async addMedia(
      id: string,
      items: ProductMediaInput[],
      shop?: string | null,
    ): Promise<ProductWriteResult> {
      const data = await apiClient.post(
        ENDPOINTS.products.media(id),
        { items },
        { params: shop ? { shop } : undefined },
      )
      return productWriteResponseSchema.parse(data)
    },

    /**
     * Asks where to upload a file chosen from the computer. The file is then sent to the
     * address in the answer (see `lib/api/upload.ts`) and its `resourceUrl` is attached with
     * `addMedia`. Never retried automatically.
     */
    async uploadTarget(
      id: string,
      file: UploadTargetRequest,
      shop?: string | null,
    ): Promise<UploadTarget> {
      const data = await apiClient.post(ENDPOINTS.products.uploadTarget(id), file, {
        params: shop ? { shop } : undefined,
      })
      return readUploadTarget(data)
    },

    /**
     * Uploads one picture from the computer (`POST /products/media/upload`, form `files` + `shop`) and
     * answers the address the store gives it (`items[0].url`), which then goes in `image_url`. The
     * request goes through our API, so a refusal (a wrong type, too big, no right…) is the backend's
     * own message. Never retried.
     */
    async uploadMedia(file: File, shop: string): Promise<string> {
      const form = new FormData()
      form.append('files', file, file.name)
      form.append('shop', shop)
      const data = await apiClient.post<unknown>(ENDPOINTS.products.mediaUpload, form, {
        timeout: PRODUCT_IMPORT_TIMEOUT_MS,
      })
      return readUploadedMediaUrl(data)
    },

    /**
     * Saves the order of a product's images: every image id, in order — the first becomes the main
     * image. The answer's fields are not documented, so it is only read for what it may carry: the
     * usual write result (the push to the store) and a `message`. Never retried automatically.
     */
    async setMediaOrder(
      id: string,
      attachmentIds: string[],
      shop?: string | null,
    ): Promise<MediaOrderAnswer> {
      const data = await apiClient.put<unknown>(
        ENDPOINTS.products.mediaOrder(id),
        { attachment_ids: attachmentIds },
        { params: shop ? { shop } : undefined },
      )
      const write = productWriteResponseSchema.safeParse(data)
      if (write.success) return { write: write.data, message: write.data.message }
      const message = z.object({ message: z.string() }).safeParse(data)
      return { write: null, message: message.success ? message.data.message : '' }
    },

    /** Removes one media attachment from a product ("Media removal queued"). Never retried automatically. */
    async removeMedia(
      id: string,
      attachmentId: string,
      shop?: string | null,
    ): Promise<ProductWriteResult> {
      const data = await apiClient.delete(
        ENDPOINTS.products.mediaItem(id, attachmentId),
        {
          params: shop ? { shop } : undefined,
        },
      )
      return productWriteResponseSchema.parse(data)
    },

    /** Retries the latest failed or pending push of a product to its store. */
    async push(id: string, shop?: string | null): Promise<ProductWriteResult> {
      const data = await apiClient.post(ENDPOINTS.products.push(id), undefined, {
        params: shop ? { shop } : undefined,
      })
      return productWriteResponseSchema.parse(data)
    },

    /** The product's recent pushes to its store, newest first. */
    async syncHistory(
      id: string,
      shop?: string | null,
      limit = 20,
    ): Promise<ProductPush[]> {
      const data = await apiClient.get(ENDPOINTS.products.sync(id), {
        params: { limit, ...(shop ? { shop } : {}) },
      })
      return productPushListSchema.parse(data)
    },

    /** One product's sales for a period (`GET /products/{id}/sales`). */
    async sales(id: string, params: ProductSalesParams): Promise<ProductSales> {
      const data = await apiClient.get(ENDPOINTS.products.sales(id), { params })
      return productSalesResponseSchema.parse(data).sales
    },

    /** One page of the orders with a product (`GET /products/{id}/sales/orders`). */
    async salesOrders(
      id: string,
      params: ProductSalesOrdersParams,
    ): Promise<ProductSalesOrders> {
      const data = await apiClient.get(ENDPOINTS.products.salesOrders(id), { params })
      return productSalesOrdersSchema.parse(data)
    },

    /** One page of the product's change history, newest first — filtered and paged by the server. */
    async activity(
      id: string,
      params: ProductActivityParams,
    ): Promise<ProductActivityResponse> {
      const data = await apiClient.get(ENDPOINTS.products.activity(id), { params })
      return productActivityResponseSchema.parse(data)
    },

    /**
     * Revises (puts back) up to 100 recorded CRM changes. The answer has `revised[]`, `skipped[]` (each with
     * a reason), `push_id` and a `message`; 409 = nothing could be revised, 404 = a line is not on this
     * product, 403 = the role can't change products. Never retried.
     */
    async reviseActivity(
      id: string,
      activityIds: (string | number)[],
      shop?: string,
    ): Promise<ProductReviseResult> {
      const data = await apiClient.post<unknown>(
        ENDPOINTS.products.reviseActivity(id),
        { activity_ids: activityIds },
        { params: shop ? { shop } : undefined },
      )
      return readProductRevise(data)
    },

    /** The store's custom fields for the dropdowns (`GET /product-details/shopify-fields?shop=`). */
    async shopifyFields(shop?: string): Promise<ShopifyFields> {
      return readShopifyFields(
        await apiClient.get(ENDPOINTS.productShopifyFields, {
          params: shop ? { shop } : undefined,
        }),
      )
    },

    /** The variants the matching-item picker offers (`GET /product-details/variants?search=`). */
    async matchingVariants(search: string): Promise<MatchingItem[]> {
      return readMatchingOptions(
        await apiClient.get(ENDPOINTS.productDetailVariants, {
          params: search.trim() ? { search: search.trim() } : undefined,
        }),
      )
    },

    /** Labels, groups, types and choices of the details / purchasing fields (`GET /product-details/fields`). */
    async detailFields(): Promise<DetailFields> {
      return readDetailFields(await apiClient.get(ENDPOINTS.productDetailFields))
    },

    /** Sage stock, details and purchasing per variant (`GET /products/{id}/operations`). */
    async operations(id: string, shop?: string): Promise<ProductOperations> {
      const data = await apiClient.get(ENDPOINTS.products.operations(id), {
        params: shop ? { shop } : undefined,
      })
      return readProductOperations(data)
    },

    /**
     * Saves the case / pack / warehouse… details of one variant (`PATCH /products/{id}/operations/{variant_id}`):
     * only the changed fields, `null` empties one. Never retried. The answer carries the whole variant.
     */
    async updateOperations(
      id: string,
      variantId: string,
      body: OperationsPatchBody,
      shop?: string,
    ) {
      const data = await apiClient.patch<unknown>(
        `${ENDPOINTS.products.operations(id)}/${encodeURIComponent(variantId)}`,
        body,
        { params: shop ? { shop } : undefined },
      )
      return readOperationsWrite(data)
    },

    /** The product's deliveries, expected first (`GET /products/{id}/deliveries`). */
    async deliveries(
      id: string,
      params: ProductDeliveryParams,
    ): Promise<ProductDeliveryList> {
      const data = await apiClient.get(ENDPOINTS.products.deliveries(id), { params })
      return readDeliveryList(data)
    },

    /** Records a delivery on order (`POST`). Never retried — a repeat would add it twice. */
    async addDelivery(id: string, body: DeliveryCreateBody) {
      // The store is a query parameter: the backend refuses it in the body (422 "The store can't be changed here.").
      const { shop, ...rest } = body
      const data = await apiClient.post<unknown>(
        ENDPOINTS.products.deliveries(id),
        rest,
        {
          params: shop ? { shop } : undefined,
        },
      )
      return readDeliveryWrite(data)
    },

    /** Records what has arrived (`PATCH`). Never retried. Stock in Sage and Shopify is not changed. */
    async updateDelivery(id: string, deliveryId: string, body: DeliveryUpdateBody) {
      const { shop, ...rest } = body
      const data = await apiClient.patch<unknown>(
        ENDPOINTS.products.delivery(id, deliveryId),
        rest,
        { params: shop ? { shop } : undefined },
      )
      return readDeliveryWrite(data)
    },

    /** The product's internal notes, pinned first then newest (`GET /products/{id}/notes`). */
    async notes(id: string, params: ProductNoteParams): Promise<ProductNoteList> {
      const data = await apiClient.get(ENDPOINTS.products.notes(id), { params })
      return readNoteList(data)
    },

    /** Adds a note (`POST`). Never retried — a repeat would add it twice. */
    async addNote(id: string, body: NoteCreateBody, shop?: string) {
      const data = await apiClient.post<unknown>(ENDPOINTS.products.notes(id), body, {
        params: shop ? { shop } : undefined,
      })
      return readNoteWrite(data)
    },

    /** Deletes a note (`DELETE`). Never retried. The text stays in the product's activity. */
    async deleteNote(id: string, noteId: string, shop?: string) {
      const data = await apiClient.delete<unknown>(ENDPOINTS.products.note(id, noteId), {
        params: shop ? { shop } : undefined,
      })
      return readNoteWrite(data)
    },

    /** Changes a note's text and / or pins it (`PATCH`). Never retried. */
    async updateNote(id: string, noteId: string, body: NoteUpdateBody, shop?: string) {
      const data = await apiClient.patch<unknown>(
        ENDPOINTS.products.note(id, noteId),
        body,
        {
          params: shop ? { shop } : undefined,
        },
      )
      return readNoteWrite(data)
    },
  },

  hr: {
    /** The attendance calendar (`GET /hr/attendance`): one row per employee per date, newest first, paged. */
    async attendance(params: AttendanceListParams): Promise<AttendanceListResponse> {
      const data = await apiClient.get(ENDPOINTS.hr.attendance, { params })
      return attendanceListResponseSchema.parse(data)
    },

    /** The taps one day is missing (`missing_taps`), wherever the answer keeps the day. */
    async attendanceMissingTaps(employee: string, date: string): Promise<string[]> {
      const data = await apiClient.get(ENDPOINTS.hr.attendanceDetails, {
        params: { employee, date },
      })
      const top = (data ?? {}) as Record<string, unknown>
      const day = (top.day ?? top.details ?? top.item ?? top.result ?? top) as Record<
        string,
        unknown
      >
      const first = Array.isArray(top.items)
        ? (top.items[0] as Record<string, unknown> | undefined)
        : undefined
      const list = top.missing_taps ?? day.missing_taps ?? first?.missing_taps
      return Array.isArray(list) ? list.filter((tap) => typeof tap === 'string') : []
    },

    /** Adds one tap (HR). Never retried. */
    async addAttendancePunch(body: AttendancePunchBody): Promise<{ message: string }> {
      const data = await apiClient.post<unknown>(ENDPOINTS.hr.attendancePunches, body)
      const message = (data as { message?: unknown } | null)?.message
      return { message: typeof message === 'string' ? message : '' }
    },

    /** The month's grid (`GET /hr/attendance/monthly`): one row per employee, paged. */
    async monthlyAttendance(
      params: MonthlyAttendanceParams,
    ): Promise<MonthlyAttendanceResponse> {
      const data = await apiClient.get(ENDPOINTS.hr.attendanceMonthly, { params })
      return monthlyAttendanceResponseSchema.parse(data)
    },

    /** The month's grid as the server's own file (`format=xlsx` keeps the colours, or `csv`). */
    async exportMonthlyAttendance(
      params: MonthlyAttendanceExportParams,
      signal?: AbortSignal,
    ): Promise<{ blob: Blob; filename: string }> {
      const file = await apiClient.getFile(ENDPOINTS.hr.attendanceMonthlyExport, {
        params,
        signal,
        timeout: PRODUCT_EXPORT_TIMEOUT_MS,
      })
      if (file.blob.size === 0 || file.blob.type.includes('json')) {
        throw new ApiError('The server did not send a file. Nothing was downloaded.', {})
      }
      return { blob: file.blob, filename: dispositionFilename(file.disposition) }
    },

    /** One employee's days as the server's own file, for the dates and status on screen. */
    async exportAttendance(
      params: AttendanceExportParams,
      signal?: AbortSignal,
    ): Promise<{ blob: Blob; filename: string }> {
      const file = await apiClient.getFile(ENDPOINTS.hr.attendanceExport, {
        params,
        signal,
        timeout: PRODUCT_EXPORT_TIMEOUT_MS,
      })
      if (file.blob.size === 0 || file.blob.type.includes('json')) {
        throw new ApiError('The server did not send a file. Nothing was downloaded.', {})
      }
      return { blob: file.blob, filename: dispositionFilename(file.disposition) }
    },

    /** The HRMS settings page (`GET /hr/settings`); `year` picks the holidays. */
    async settings(year: number): Promise<HrSettings> {
      const data = await apiClient.get(ENDPOINTS.hr.settings, { params: { year } })
      return hrSettingsSchema.parse(data)
    },

    /** Saves one role's schedule (`PUT /hr/settings/roles/{role}`). Never retried. */
    async saveRoleSchedule(role: string, body: HrRoleScheduleBody): Promise<HrRoleSaved> {
      const data = await apiClient.put<unknown>(ENDPOINTS.hr.settingsRole(role), body)
      return hrRoleSavedSchema.parse(data)
    },

    /** Saves the overtime rules (`PUT /hr/settings/general`). Never retried. */
    async saveHrGeneral(body: HrGeneralBody): Promise<HrGeneralSaved> {
      const data = await apiClient.put<unknown>(ENDPOINTS.hr.settingsGeneral, body)
      return hrGeneralSavedSchema.parse(data)
    },

    /** Adds a holiday (`POST /hr/holidays`). Never retried — a repeat could add it twice. */
    async addHoliday(body: HrHolidayBody): Promise<HrHolidaySaved> {
      const { notify_staff, ...rest } = body
      const data = await apiClient.post<unknown>(ENDPOINTS.hr.holidays, rest, {
        params: notify_staff === undefined ? undefined : { notify_staff },
      })
      return hrHolidaySavedSchema.parse(data)
    },

    /** A year's holidays as the server's own file. */
    async exportHolidays(year: number): Promise<{ blob: Blob; filename: string }> {
      const file = await apiClient.getFile(ENDPOINTS.hr.holidaysExport, {
        params: { year },
        timeout: PRODUCT_EXPORT_TIMEOUT_MS,
      })
      if (file.blob.size === 0 || file.blob.type.includes('json')) {
        throw new ApiError('The server did not send a file. Nothing was downloaded.', {})
      }
      return { blob: file.blob, filename: dispositionFilename(file.disposition) }
    },

    /** Checks (`dryRun`) or imports a holidays file. Never retried. */
    async importHolidays(
      file: File,
      options: HolidayImportOptions,
    ): Promise<HolidayImportAnswer> {
      const data = await apiClient.post<unknown>(
        ENDPOINTS.hr.holidaysImport,
        buildHolidayImportForm(file, options),
        { timeout: PRODUCT_IMPORT_TIMEOUT_MS },
      )
      return readHolidayImport(data)
    },

    /** Renames the holiday on a date (`PUT /hr/holidays/{date}`). Never retried. */
    async renameHoliday(date: string, name: string): Promise<HrHolidaySaved> {
      const data = await apiClient.put<unknown>(ENDPOINTS.hr.holiday(date), { name })
      return hrHolidaySavedSchema.parse(data)
    },

    /** The payroll for a week or month (`GET /hr/payroll`), filtered, sorted and paged by the server. */
    async payroll(params: PayrollParams): Promise<Payroll> {
      const data = await apiClient.get<unknown>(ENDPOINTS.hr.payroll, { params })
      return payrollResponseSchema.parse(data)
    },

    /** One employee's payroll: the row and every day of a week or month (`GET /hr/payroll/employees/{ref}`). */
    async employeePayroll(
      ref: string,
      params: EmployeePayrollParams,
    ): Promise<EmployeePayroll> {
      const data = await apiClient.get<unknown>(ENDPOINTS.hr.payrollEmployee(ref), {
        params,
      })
      return employeePayrollResponseSchema.parse(data)
    },

    /** One employee's payroll as the text of a CSV file (`GET /hr/payroll/employees/{ref}/export`). */
    async exportEmployeePayroll(
      ref: string,
      params: EmployeePayrollParams,
      signal?: AbortSignal,
    ): Promise<string> {
      return readCsvFile(ENDPOINTS.hr.payrollEmployeeExport(ref), params, signal)
    },

    /**
     * Checks or imports a staff CSV (`POST /hr/import/employees`: `file`, `dry_run`, `existing`,
     * `store`, `send_welcome`). With `dryRun` nothing is saved. Never retried — a repeat could
     * create people twice.
     */
    async importEmployees(
      file: File,
      options: StaffImportOptions,
    ): Promise<StaffImportAnswer> {
      const data = await apiClient.post<unknown>(
        ENDPOINTS.hr.importEmployees,
        buildStaffImportForm(file, options),
        { timeout: PRODUCT_IMPORT_TIMEOUT_MS },
      )
      return readStaffImport(data)
    },

    /** Confirms or un-confirms pay (`POST /hr/payroll/confirm`). Never retried. */
    async confirmPayroll(body: PayrollConfirmBody): Promise<PayrollConfirmAnswer> {
      const data = await apiClient.post<unknown>(ENDPOINTS.hr.payrollConfirm, body)
      return readPayrollConfirm(data)
    },

    /** The payroll as the text of a CSV file (`GET /hr/payroll/export`, same filters, no paging). */
    async exportPayroll(params: PayrollParams, signal?: AbortSignal): Promise<string> {
      return readCsvFile(ENDPOINTS.hr.payrollExport, params, signal)
    },

    /** Saves HR's amounts for one month (`PUT /hr/payroll/payslips/{ref}?month=`). Never retried. */
    async savePayslip(
      ref: string,
      month: string,
      body: PayslipSaveBody,
    ): Promise<PayslipAnswer> {
      const data = await apiClient.put<unknown>(ENDPOINTS.hr.payslip(ref), body, {
        params: { month },
      })
      // Already saved: an answer that can't be read is still a success.
      return readPayslipSave(data)
    },

    /** One month's payslip (`GET /hr/payroll/payslips/{ref}?month=`). */
    async payslip(ref: string, month: string): Promise<PayslipAnswer> {
      const data = await apiClient.get<unknown>(ENDPOINTS.hr.payslip(ref), {
        params: { month },
      })
      return payslipResponseSchema.parse(data)
    },

    /** The payslip as a PDF file (`GET …/pdf?month=`). */
    async payslipPdf(
      ref: string,
      month: string,
      inline = false,
    ): Promise<{ blob: Blob; filename: string }> {
      const file = await apiClient.getFile(ENDPOINTS.hr.payslipPdf(ref), {
        params: inline ? { month, inline: true } : { month },
        headers: { Accept: 'application/pdf, application/json;q=0.5' },
      })
      if (file.blob.size === 0 || file.blob.type.includes('json')) {
        throw new ApiError('The server did not send a file. Nothing was downloaded.', {})
      }
      return { blob: file.blob, filename: dispositionFilename(file.disposition) }
    },

    /** Marks a month as paid for one or many employees (`POST …/payslips/pay`). Never retried. */
    async payPayslips(body: PayslipPayBody): Promise<PayslipMessage> {
      const data = await apiClient.post<unknown>(ENDPOINTS.hr.payslipsPay, body)
      return readPayslipMessage(data)
    },

    /** Reopens a paid month (`POST …/payslips/reopen`). Never retried. */
    async reopenPayslip(body: PayslipReopenBody): Promise<PayslipMessage> {
      const data = await apiClient.post<unknown>(ENDPOINTS.hr.payslipsReopen, body)
      return readPayslipMessage(data)
    },

    /** One employee's months for a year (`GET …/employees/{ref}/payslips?year=`). */
    async employeePayslips(ref: string, year: number): Promise<PayslipYear> {
      const data = await apiClient.get<unknown>(ENDPOINTS.hr.employeePayslips(ref), {
        params: { year },
      })
      return payslipYearResponseSchema.parse(data)
    },

    /** Saves the salary and pay type (`PUT /hr/employees/{ref}`). Never retried. */
    async saveEmployeeSalary(
      ref: string,
      body: EmployeeSalaryBody,
    ): Promise<PayslipMessage> {
      const data = await apiClient.put<unknown>(ENDPOINTS.hr.employee(ref), body)
      return readPayslipMessage(data)
    },

    /** The salary in effect today, the planned one and the history (`GET /hr/employees/{ref}`). */
    async salaryRecord(ref: string): Promise<SalaryRecord> {
      const data = await apiClient.get<unknown>(ENDPOINTS.hr.employee(ref))
      return readSalaryRecord(data)
    },

    /** Removes a planned salary change. Never retried. */
    async deleteSalaryChange(
      ref: string,
      startsOn: string,
    ): Promise<{ message: string }> {
      const data = await apiClient.delete<{ message?: unknown } | null | ''>(
        ENDPOINTS.hr.salaryChange(ref, startsOn),
      )
      // An empty answer still means it was removed.
      const message = data ? data.message : ''
      return { message: typeof message === 'string' ? message : '' }
    },

    /** The payroll settings (`GET /hr/payroll/settings`). */
    async payrollSettings(): Promise<PayrollSettingsAnswer> {
      const data = await apiClient.get<unknown>(ENDPOINTS.hr.payrollSettings)
      return payrollSettingsResponseSchema.parse(data)
    },

    /** Saves what changed in the settings (`PUT /hr/payroll/settings`). Never retried. */
    async savePayrollSettings(body: PayrollSettingsBody): Promise<PayrollSettingsAnswer> {
      const data = await apiClient.put<unknown>(ENDPOINTS.hr.payrollSettings, body)
      // Already saved: the settings it sends back are read as leniently as a GET's.
      return payrollSettingsResponseSchema.parse(
        data !== null && typeof data === 'object' ? data : {},
      )
    },

    /** Removes the holiday on a date (`DELETE /hr/holidays/{date}`). Never retried. */
    async deleteHoliday(date: string, notifyStaff?: boolean): Promise<HrHolidaySaved> {
      const data = await apiClient.delete<unknown>(ENDPOINTS.hr.holiday(date), {
        params: notifyStaff === undefined ? undefined : { notify_staff: notifyStaff },
      })
      return hrHolidaySavedSchema.parse(data)
    },

    /**
     * The leave types and their yearly allowances (`GET /hr/settings/leave-types` answers 405, so they are
     * read from `GET /hr/leave/me`, whose
     * `leave_types` (code, name, colour, paid) and `balances` (days per year) carry everything.
     */
    async leaveTypes(): Promise<LeaveTypeSetting[]> {
      const me = await api.hr.myLeave()
      const seen = new Set<string>()
      const rows: LeaveTypeSetting[] = []
      for (const type of me.leaveTypes) {
        const balance = me.balances.find((item) => item.code === type.code)
        seen.add(type.code)
        rows.push({
          code: type.code,
          name: type.name,
          color: type.color || balance?.color || '',
          paid: type.paid,
          daysPerYear: balance?.daysPerYear ?? null,
          active: null,
          allowanceRule: type.allowanceRule,
        })
      }
      for (const balance of me.balances) {
        if (!balance.code || seen.has(balance.code)) continue
        rows.push({
          code: balance.code,
          name: balance.name,
          color: balance.color,
          paid: null,
          daysPerYear: balance.daysPerYear,
          active: null,
          allowanceRule: '',
        })
      }
      return rows
    },

    /**
     * Adds a leave type (`POST /hr/settings/leave-types`). Never retried — a repeat could add it
     * twice. The one exception, as for the lock keys: if the backend answers **405** (it does not
     * take `POST` on this address) nothing was done, so the same body is sent once as `PUT`; a 405
     * from that too is shown as it is.
     */
    async addLeaveType(
      body: LeaveTypeBody,
    ): Promise<{ leaveType: LeaveTypeSetting | null; message: string }> {
      try {
        const data = await apiClient.post<unknown>(ENDPOINTS.hr.leaveTypes, body)
        return readLeaveTypeWrite(data)
      } catch (error) {
        if (!(error instanceof ApiError) || error.status !== 405) throw error
        const data = await apiClient.put<unknown>(ENDPOINTS.hr.leaveTypes, body)
        return readLeaveTypeWrite(data)
      }
    },

    /**
     * Edits a leave type (`PUT /hr/settings/leave-types/{code}`): only the fields in `body` change.
     * Never retried. The answer is `{ message, leave_type }`.
     */
    async updateLeaveType(
      code: string,
      body: LeaveTypeUpdateBody,
    ): Promise<{ leaveType: LeaveTypeSetting | null; message: string }> {
      const data = await apiClient.put<unknown>(ENDPOINTS.hr.leaveType(code), body)
      return readLeaveTypeWrite(data)
    },

    /**
     * Deletes a leave type that was never used (`DELETE /hr/settings/leave-types/{code}`). A used one
     * answers 409 (the backend's message says to set it inactive instead). Never retried.
     */
    async deleteLeaveType(code: string): Promise<{ message: string }> {
      const data = await apiClient.delete<unknown>(ENDPOINTS.hr.leaveType(code))
      return { message: readLeaveTypeWrite(data).message }
    },

    /** The signed-in person's balances and requests (`GET /hr/leave/me`). */
    async myLeave(year?: number): Promise<MyLeave> {
      const data = await apiClient.get(ENDPOINTS.hr.leaveMe, {
        params: year ? { year } : undefined,
      })
      return readMyLeave(data)
    },

    /** One employee's balances and requests (`GET /hr/leave/employees/{ref}`): HR and administrators. */
    async employeeLeave(ref: string, year?: number): Promise<MyLeave> {
      const data = await apiClient.get(ENDPOINTS.hr.leaveEmployee(ref), {
        params: year ? { year } : undefined,
      })
      return readMyLeave(data)
    },

    /** One request with its timeline (`GET /hr/leave/{id}`). */
    async leaveDetail(id: string): Promise<LeaveDetail> {
      const data = await apiClient.get(ENDPOINTS.hr.leaveItem(id))
      return readLeaveDetail(data)
    },

    /** Corrects a request (`PUT /hr/leave/{id}`, `change_reason` required). Never retried. */
    async updateLeave(
      id: string,
      body: LeaveUpdateBody,
    ): Promise<{ leave: LeaveItem | null; message: string }> {
      const data = await apiClient.put<unknown>(ENDPOINTS.hr.leaveItem(id), body)
      return readLeaveWrite(data)
    },

    /** Counts the days of a request before it is sent (`POST /hr/leave/preview`). */
    async previewLeave(body: LeaveApplyBody): Promise<LeavePreview> {
      const data = await apiClient.post<unknown>(ENDPOINTS.hr.leavePreview, body)
      return readLeavePreview(data)
    },

    /** Applies for leave (`POST /hr/leave`). Never retried — a repeat could apply twice. */
    async applyLeave(
      body: LeaveApplyBody,
    ): Promise<{ leave: LeaveItem | null; message: string }> {
      const data = await apiClient.post<unknown>(ENDPOINTS.hr.leave, body)
      return readLeaveWrite(data)
    },

    /** Every employee's leave (`GET /hr/leave`): HR and administrators only. */
    async leaveList(params: LeaveListParams): Promise<LeaveList> {
      const data = await apiClient.get(ENDPOINTS.hr.leave, { params })
      return readLeaveList(data)
    },

    /**
     * The requests matching the list's filters as the CSV file the server builds (`GET
     * /hr/leave/export`), with its name from `Content-Disposition` ('' when it names none).
     */
    async exportLeave(
      params: Omit<LeaveListParams, 'page' | 'page_size'>,
      signal?: AbortSignal,
    ): Promise<{ blob: Blob; filename: string }> {
      const file = await apiClient.getFile(ENDPOINTS.hr.leaveExport, {
        params,
        signal,
        timeout: PRODUCT_EXPORT_TIMEOUT_MS,
        headers: { Accept: 'text/csv, application/json;q=0.5' },
      })
      if (file.blob.size === 0 || file.blob.type.includes('json')) {
        throw new ApiError('The server did not send a file. Nothing was downloaded.', {})
      }
      return { blob: file.blob, filename: dispositionFilename(file.disposition) }
    },

    /**
     * Approves, rejects or cancels a request. Never retried. A cancel sends its text as `reason`
     * (required, and the backend refuses a `note` there); approve and reject send it as `note`.
     */
    async leaveAction(
      id: string,
      action: 'approve' | 'reject' | 'cancel',
      note?: string,
    ): Promise<{ leave: LeaveItem | null; message: string }> {
      const data = await apiClient.post<unknown>(
        ENDPOINTS.hr.leaveAction(id, action),
        !note ? {} : action === 'cancel' ? { reason: note } : { note },
      )
      return readLeaveWrite(data)
    },

    /** The live total of a manual-hours request (`POST /hr/attendance/requests/preview`). */
    async previewAttendanceRequest(
      body: AttendanceRequestBody,
    ): Promise<AttendanceRequestPreview> {
      const data = await apiClient.post<unknown>(
        ENDPOINTS.hr.attendanceRequestsPreview,
        body,
      )
      return readAttendanceRequestPreview(data)
    },

    /** Sends a manual-hours request (`POST /hr/attendance/requests`). Never retried. */
    async createAttendanceRequest(
      body: AttendanceRequestBody,
    ): Promise<{ request: AttendanceRequest | null; message: string }> {
      const data = await apiClient.post<unknown>(ENDPOINTS.hr.attendanceRequests, body)
      return readAttendanceRequestWrite(data)
    },

    /** The signed-in person's own requests (`GET /hr/attendance/requests/me`). */
    async myAttendanceRequests(
      params: AttendanceRequestListParams,
    ): Promise<AttendanceRequestList> {
      const data = await apiClient.get(ENDPOINTS.hr.attendanceRequestsMe, { params })
      return readAttendanceRequestList(data)
    },

    /** Everyone's requests (`GET /hr/attendance/requests`): HR and administrators. */
    async attendanceRequestList(
      params: AttendanceRequestListParams,
    ): Promise<AttendanceRequestList> {
      const data = await apiClient.get(ENDPOINTS.hr.attendanceRequests, { params })
      return readAttendanceRequestList(data)
    },

    /** Approves, rejects (with a reason) or cancels a request. Never retried. */
    async attendanceRequestAction(
      id: string,
      action: 'approve' | 'reject' | 'cancel',
      reason?: string,
    ): Promise<{ request: AttendanceRequest | null; message: string }> {
      const data = await apiClient.post<unknown>(
        ENDPOINTS.hr.attendanceRequestAction(id, action),
        reason ? { reason } : {},
      )
      return readAttendanceRequestWrite(data)
    },

    /** The signed-in person's own days (`GET /hr/attendance/me`). */
    async myAttendance(params: MyAttendanceParams): Promise<MyAttendanceResponse> {
      const data = await apiClient.get(ENDPOINTS.hr.attendanceMe, { params })
      return myAttendanceResponseSchema.parse(data)
    },

    /** Emails a one-time code (`POST /hr/pin/request`). Never retried. */
    async requestPinCode(body: PinRequestBody): Promise<PinCodeSent> {
      const answer = pinRequestAnswerSchema.parse(
        await apiClient.post<unknown>(ENDPOINTS.hr.pinRequest, body),
      )
      const code = answer.code ?? answer.result
      return {
        message: answer.message?.trim() ?? '',
        sentTo: code?.sent_to?.trim() ?? '',
        expiresInSeconds: code?.expires_in_seconds ?? null,
        resendAfterSeconds: code?.resend_after_seconds ?? null,
      }
    },
    /**
     * Checks the code (`POST /hr/pin/verify`): for `view` the answer carries the PIN, for
     * `change` the new PIN is set. The code and PINs travel only in the body. Never retried.
     */
    async verifyPin(body: PinVerifyBody): Promise<PinVerified> {
      const answer = pinVerifyAnswerSchema.parse(
        await apiClient.post<unknown>(ENDPOINTS.hr.pinVerify, body),
      )
      return {
        message: answer.message?.trim() ?? '',
        pin: answer.result?.pin?.trim() ?? '',
        showSeconds: answer.result?.show_seconds ?? null,
        changeRequired: answer.result?.change_required === true,
        codeValid: answer.result?.code_valid ?? null,
        codeExpiresInSeconds: answer.result?.expires_in_seconds ?? null,
      }
    },
    /** The signed-in person's own profile (`GET /hr/profile`, answer `{ profile }`). */
    async profile(): Promise<Profile> {
      const data = await apiClient.get(ENDPOINTS.hr.profile)
      return profileResponseSchema.parse(data).profile
    },

    /**
     * Updates the signed-in person's own profile (`PUT /hr/profile`, any subset of
     * `ProfileUpdateBody`). Returns the backend's message and the updated profile when the answer
     * carries one. Never retried automatically.
     */
    async updateProfile(
      body: ProfileUpdateBody,
    ): Promise<{ profile: Profile | null; message: string }> {
      const data = await apiClient.put(ENDPOINTS.hr.profile, body)
      const answer = profileUpdateAnswerSchema.safeParse(data)
      return {
        profile: answer.success ? (answer.data.profile ?? null) : null,
        message: answer.success ? (answer.data.message ?? '') : '',
      }
    },
  },

  suppliers: {
    /** The suppliers, most used first (`GET /suppliers`). */
    async list(params: SupplierListParams): Promise<SupplierList> {
      const data = await apiClient.get<unknown>(ENDPOINTS.suppliers.list, { params })
      return readSupplierList(data)
    },

    /** Adds or changes a supplier (`PUT /suppliers/{code}`). Never retried. */
    async save(
      code: string,
      body: SupplierUpdateBody,
      shop?: string,
    ): Promise<{ message: string; supplier: Supplier | null }> {
      const data = await apiClient.put<unknown>(ENDPOINTS.suppliers.one(code), body, {
        params: shop ? { shop } : undefined,
      })
      return readSupplierWrite(data)
    },
  },

  shops: {
    /**
     * Stores the signed-in user may see, in dropdown order (admins see all). `assignable: true`
     * asks only for the stores that may be given to a user (`GET /shops?assignable=true`).
     */
    async list(params?: { assignable?: boolean }): Promise<Shop[]> {
      const data = await apiClient.get(
        ENDPOINTS.shops.list,
        params?.assignable ? { params: { assignable: true } } : undefined,
      )
      return shopListResponseSchema.parse(data).items
    },
  },

  users: {
    /** One page of the user's change history, newest first — filtered and paged by the server. */
    async activity(id: string, params: UserHistoryParams): Promise<UserHistoryResponse> {
      const data = await apiClient.get(ENDPOINTS.users.activity(id), { params })
      return productActivityResponseSchema.parse(data)
    },

    /** One page of CRM users, filtered server-side. Needs a signed-in session. */
    async list(params: UserListParams): Promise<UserListResponse> {
      const data = await apiClient.get(ENDPOINTS.users.list, { params })
      return userListResponseSchema.parse(data)
    },

    /** One user's full record (`GET /users/{user_id}`, the user's UUID). */
    async detail(id: string): Promise<UserDetail> {
      const data = await apiClient.get(ENDPOINTS.users.detail(id))
      return userDetailResponseSchema.parse(data)
    },

    /**
     * Updates a user (`PUT /users/{user_id}`). Returns the updated user when the answer carries
     * one (else null) and the backend's message. Never retried automatically.
     */
    async update(
      id: string,
      body: UserUpdateBody,
    ): Promise<{ user: UserDetail | null; message: string }> {
      const data = await apiClient.put(ENDPOINTS.users.update(id), body)
      const user = userDetailResponseSchema.safeParse(data)
      const message = userUpdateAnswerSchema.safeParse(data)
      return {
        user: user.success ? user.data : null,
        message: message.success ? (message.data.message ?? '') : '',
      }
    },

    /** Creates a staff user (they sign in by emailed code or Google). Returns the new user. */
    async create(body: UserCreateBody): Promise<UserItem> {
      const data = await apiClient.post(ENDPOINTS.users.create, body)
      return userCreateResponseSchema.parse(data).user
    },

    /**
     * Switches the email reminders of the given users on or off (`PUT /users/reminders`,
     * body `{ user_ids, enabled }`). Never retried automatically.
     */
    /**
     * Sends the welcome email (`POST /users/welcome-emails`): to everyone still waiting when no ids
     * are given (body `{}`), else to those users. Never retried — a repeat could send twice.
     */
    async sendWelcomeEmails(userIds?: string[]): Promise<WelcomeEmailsAnswer> {
      const data = await apiClient.post(
        ENDPOINTS.users.welcomeEmails,
        userIds && userIds.length > 0 ? { user_ids: userIds } : {},
      )
      const body =
        data && typeof data === 'object' && 'result' in data && data.result
          ? {
              message: (data as { message?: unknown }).message,
              ...(data.result as object),
            }
          : data
      return welcomeEmailsAnswerSchema.parse(body ?? {})
    },

    async setReminders(
      userIds: string[],
      enabled: boolean,
    ): Promise<{ message: string }> {
      const data = await apiClient.put(ENDPOINTS.users.reminders, {
        user_ids: userIds,
        enabled,
      })
      const parsed = userRemindersAnswerSchema.safeParse(data)
      return { message: parsed.success ? (parsed.data.message ?? '') : '' }
    },

    /**
     * Deletes a user by id (`DELETE /users/{user_id}`). A soft delete: the account is
     * deactivated and hidden, and its activity history is kept. Never retried automatically.
     */
    async remove(id: string): Promise<{ message: string }> {
      const data = await apiClient.delete(ENDPOINTS.users.remove(id))
      const parsed = userDeleteAnswerSchema.safeParse(data)
      return { message: parsed.success ? (parsed.data.message ?? '') : '' }
    },
  },

  roles: {
    /** Every role the backend knows (the create form and the role filter use their names). */
    async list(): Promise<Role[]> {
      const data = await apiClient.get(ENDPOINTS.roles.list)
      return roleListResponseSchema.parse(data).items
    },

    /** Every role with its permissions, plus the areas (`features`) — for the Permissions editor. */
    async catalog(): Promise<{
      roles: (Role & { access: Record<string, AreaAccess> })[]
      features: RoleFeature[]
    }> {
      const data = await apiClient.get(ENDPOINTS.roles.list)
      const parsed = roleListResponseSchema.parse(data)
      const features =
        typeof data === 'object' && data !== null
          ? readRoleFeatures((data as Record<string, unknown>).features)
          : []
      return {
        roles: parsed.items.map((role) => ({
          ...role,
          access: readAreaAccess(role.permissions),
        })),
        features,
      }
    },

    /** Adds a role (`POST /roles`: `name`, `label`, optional `description`). Never retried. */
    async create(body: RoleCreateBody): Promise<{ message: string }> {
      const data = await apiClient.post<unknown>(ENDPOINTS.roles.list, body)
      return { message: readRoleSave(data).message }
    },

    /**
     * Deletes a role (`DELETE /roles/{name}`). Never retried. The backend decides whether it may go
     * (a role with users, or one it keeps, answers with its own message).
     */
    async remove(role: string): Promise<{ message: string }> {
      const data = await apiClient.delete<unknown>(ENDPOINTS.roles.detail(role))
      const message =
        typeof data === 'object' && data !== null && 'message' in data
          ? (data as { message?: unknown }).message
          : ''
      return { message: typeof message === 'string' ? message : '' }
    },

    /**
     * Saves one area of a role (`PATCH /roles/{name}/permissions/{area}`, `{ view, manage }` — only
     * the switches the area has). Never retried; it changes every user with the role.
     */
    async setPermission(
      role: string,
      area: string,
      access: Partial<AreaAccess>,
    ): Promise<{ message: string }> {
      const data = await apiClient.patch<unknown>(
        ENDPOINTS.roles.permission(role, area),
        access,
      )
      return { message: readRoleSave(data).message }
    },

    /** Saves a role's permissions (`PUT /roles/{role}`). Never retried; changes every user with the role. */
    async savePermissions(
      role: string,
      permissions: Record<string, Partial<AreaAccess>>,
    ) {
      const data = await apiClient.put<unknown>(ENDPOINTS.roles.detail(role), {
        permissions,
      })
      return readRoleSave(data)
    },
  },

  activity: {
    /** One page of the activity log, newest first, filtered server-side. */
    async list(params: ActivityListParams): Promise<ActivityListResponse> {
      const data = await apiClient.get(ENDPOINTS.activity.list, { params })
      return activityListResponseSchema.parse(data)
    },

    /** Every action name that appears in the log, with how often (for the filter dropdown). */
    async actions(): Promise<ActivityActionCount[]> {
      const data = await apiClient.get(ENDPOINTS.activity.actions)
      return activityActionsResponseSchema.parse(data).items
    },
  },

  invoices: {
    /**
     * One page of the Sage 50 invoices — `items`, `totals` (for everything the filters match),
     * `kind_counts` and the paging — filtered, searched, sorted and paged by the server.
     */
    async list(params: InvoiceListParams): Promise<InvoiceListResponse> {
      try {
        const data = await apiClient.get(ENDPOINTS.invoices.list, { params })
        return readInvoiceList(data)
      } catch (error) {
        // A bare "Not Found" says nothing: name the address that was asked for.
        if (error instanceof ApiError && error.status === 404) {
          throw new ApiError(
            `The server answered “Not Found” for GET /api${ENDPOINTS.invoices.list}: the invoices route is not at that address. Check its path in the API documentation.`,
            { status: 404, data: error.data },
          )
        }
        throw error
      }
    },
  },

  sageOrders: {
    /** One page of the Sage 50 sales orders: `items`, `totals` and `status_counts` for everything the filters match, and the paging. */
    async list(params: SageOrderListParams): Promise<SageOrderListResponse> {
      const data = await apiClient.get(ENDPOINTS.sageOrders.list, { params })
      return readSageOrderList(data)
    },

    /** The orders as a CSV file (the backend builds it; one call returns every match). */
    async export(params: SageOrderExportParams, signal?: AbortSignal): Promise<string> {
      return readCsvFile(ENDPOINTS.sageOrders.export, params, signal)
    },

    /** One order in full, asked for when its page opens. */
    async detail(orderNumber: string): Promise<SageOrderDetail> {
      const data = await apiClient.get(ENDPOINTS.sageOrders.detail(orderNumber))
      return readSageOrderDetail(data)
    },
  },

  pricing: {
    /** One page of price lists (or customer price sets). */
    async lists(params: PriceListParams): Promise<PriceListsResponse> {
      return readPriceLists(await apiClient.get(ENDPOINTS.pricing.lists, { params }))
    },

    /** Creates a price list (never retried). */
    async create(
      shop: string | undefined,
      body: { code: string; name: string; note?: string },
    ): Promise<PriceListResponse> {
      return readPriceList(
        await apiClient.post(ENDPOINTS.pricing.lists, {
          ...(shop ? { shop } : {}),
          ...body,
        }),
      )
    },

    async list(code: string, kind: PriceKind, shop?: string): Promise<PriceListResponse> {
      return readPriceList(
        await apiClient.get(ENDPOINTS.pricing.list(code), {
          params: { kind, ...(shop ? { shop } : {}) },
        }),
      )
    },

    /** Renames a list, changes its note or switches it on / off (only the fields given are sent). */
    async update(
      code: string,
      kind: PriceKind,
      shop: string | undefined,
      body: { name?: string; note?: string; is_active?: boolean },
    ): Promise<PriceListResponse> {
      return readPriceList(
        await apiClient.put(ENDPOINTS.pricing.list(code), body, {
          params: { kind, ...(shop ? { shop } : {}) },
        }),
      )
    },

    async prices(code: string, params: PricesParams): Promise<PricesResponse> {
      return readPrices(await apiClient.get(ENDPOINTS.pricing.prices(code), { params }))
    },

    /** Adds or changes prices (≤ 500 a call). */
    async savePrices(
      code: string,
      kind: PriceKind,
      shop: string | undefined,
      prices: PriceInput[],
    ): Promise<PriceWriteResponse> {
      return readPriceWrite(
        await apiClient.put(
          ENDPOINTS.pricing.prices(code),
          { prices },
          { params: { kind, ...(shop ? { shop } : {}) } },
        ),
      )
    },

    /** Recalculates cost- and retail-based prices; `dryRun` (the API's default) only lists the changes. */
    async recalculate(
      code: string,
      kind: PriceKind,
      shop: string | undefined,
      dryRun: boolean,
    ): Promise<RecalcResponse> {
      return readRecalc(
        await apiClient.post(ENDPOINTS.pricing.recalculate(code), undefined, {
          params: { kind, dry_run: dryRun, ...(shop ? { shop } : {}) },
        }),
      )
    },

    async customers(code: string, params: PricesParams): Promise<PriceCustomersResponse> {
      return readPriceCustomers(
        await apiClient.get(ENDPOINTS.pricing.customers(code), { params }),
      )
    },

    /** Adds or removes customers (by customer code) on a list. */
    async changeCustomers(
      code: string,
      shop: string | undefined,
      body: { add?: string[]; remove?: string[] },
    ): Promise<PriceCustomersWriteResponse> {
      return readPriceCustomersWrite(
        await apiClient.post(ENDPOINTS.pricing.customers(code), body, {
          params: shop ? { shop } : undefined,
        }),
      )
    },

    async history(code: string, params: PricesParams): Promise<PriceHistoryResponse> {
      return readPriceHistory(
        await apiClient.get(ENDPOINTS.pricing.history(code), { params }),
      )
    },

    /** Ends a price: customers pay their next level; the history keeps it. */
    async endPrice(
      code: string,
      kind: PriceKind,
      shop: string | undefined,
      sku: string,
      minQty?: number,
    ): Promise<PriceListResponse> {
      return readPriceList(
        await apiClient.delete(ENDPOINTS.pricing.prices(code), {
          params: {
            kind,
            sku,
            ...(minQty !== undefined ? { min_qty: minQty } : {}),
            ...(shop ? { shop } : {}),
          },
        }),
      )
    },
  },

  sageStock: {
    /** One page of the Sage 50 stock items: `items`, `totals` and `tab_counts` for everything the filters match, and the paging. */
    async list(params: SageStockListParams): Promise<SageStockListResponse> {
      const data = await apiClient.get(ENDPOINTS.sageStock.list, { params })
      return readSageStockList(data)
    },

    /** The stock items as a CSV file (the backend builds it; one call returns every match). */
    async export(params: SageStockExportParams, signal?: AbortSignal): Promise<string> {
      return readCsvFile(ENDPOINTS.sageStock.export, params, signal)
    },

    /** One stock item in full, asked for when its page opens. */
    async detail(stockCode: string): Promise<SageStockDetail> {
      const data = await apiClient.get(ENDPOINTS.sageStock.detail(stockCode))
      return readSageStockDetail(data)
    },
  },

  sageCustomers: {
    /** One page of the Sage 50 customers: `items`, `totals` and `tab_counts` for everything the filters match, and the paging. */
    async list(params: SageCustomerListParams): Promise<SageCustomerListResponse> {
      const data = await apiClient.get(ENDPOINTS.sageCustomers.list, { params })
      return readSageCustomerList(data)
    },

    /** The customers as a CSV file (the backend builds it; one call returns every match). */
    async export(
      params: SageCustomerExportParams,
      signal?: AbortSignal,
    ): Promise<string> {
      return readCsvFile(ENDPOINTS.sageCustomers.export, params, signal)
    },

    /** One customer in full, asked for when its page opens. */
    async detail(accountRef: string): Promise<SageCustomerDetail> {
      const data = await apiClient.get(ENDPOINTS.sageCustomers.detail(accountRef))
      return readSageCustomerDetail(data)
    },

    /** The customer's statement: every transaction matching the filters, with the totals. */
    async transactions(
      accountRef: string,
      params: SageTransactionParams,
    ): Promise<SageTransactionsResponse> {
      const data = await apiClient.get(ENDPOINTS.sageCustomers.transactions(accountRef), {
        params,
      })
      return readSageTransactions(data)
    },

    /** The customer's contact history, newest first, a page at a time. */
    async contactHistory(
      accountRef: string,
      params: { page: number; page_size: number },
    ): Promise<SageContactHistoryResponse> {
      const data = await apiClient.get(
        ENDPOINTS.sageCustomers.contactHistory(accountRef),
        {
          params,
        },
      )
      return readSageContactHistory(data)
    },
  },

  invoiceDetail: {
    /**
     * One invoice in full — its lines, addresses, totals, VAT analysis and payments — by its
     * number, asked for when its page opens. The answer is the source of truth for the page.
     */
    async get(number: string): Promise<InvoiceDetail> {
      const data = await apiClient.get(ENDPOINTS.invoices.detail(number))
      return readInvoiceDetail(data)
    },
  },

  auth: {
    /** Step 1 of login: emails a 6-digit code (valid 10 minutes). */
    async requestOtp(email: string): Promise<OtpRequestResponse> {
      const data = await apiClient.post(ENDPOINTS.auth.requestOtp, { email })
      return otpRequestResponseSchema.parse(data)
    },

    /** Step 2 of login: exchanges the code for a session (a cookie the backend sets; 30 days with `rememberMe`, else 1 day). */
    async verifyOtp(
      email: string,
      code: string,
      rememberMe: boolean,
    ): Promise<LoginResponse> {
      const data = await apiClient.post(ENDPOINTS.auth.verifyOtp, {
        email,
        code,
        remember_me: rememberMe,
      })
      return keepCsrfToken(withPinFlag(loginResponseSchema.parse(data)))
    },

    /**
     * Google sign-in: exchanges a Google ID token (the `credential` from
     * Google Identity Services) for an access token. Only emails that
     * already belong to an active CRM user can sign in.
     */
    async google(
      credential: string,
      nonce: string,
      rememberMe: boolean,
    ): Promise<LoginResponse> {
      const data = await apiClient.post(ENDPOINTS.auth.google, {
        credential,
        // The same value that was given to Google for this sign-in (8–256 characters).
        nonce,
        remember_me: rememberMe,
      })
      return keepCsrfToken(withPinFlag(loginResponseSchema.parse(data)))
    },

    /**
     * The signed-in user, from the session cookie the browser sends with the request. 200 means
     * signed in (the answer carries the user's permissions), 401 means it is not.
     */
    async me(): Promise<MeResponse> {
      const data = await apiClient.get(ENDPOINTS.auth.me)
      return withPinFlag(meResponseSchema.parse(data))
    },

    /**
     * This session's CSRF token (`GET /auth/csrf`), asked for after a reload — the sign-in answer
     * carries it the first time. It is kept in memory only (`setCsrfToken`). The answer also says
     * how many idle minutes the session lasts (`idle_timeout_minutes`), which is returned.
     */
    async csrf(): Promise<{ idleTimeoutMinutes: number | null }> {
      const { idleTimeoutMinutes } = await refreshCsrfSession()
      return { idleTimeoutMinutes }
    },

    /**
     * Signs the account out of every device (`POST /auth/logout-all`; the client adds the
     * `X-CSRF-Token` header, as for every change). With `keepThisDevice` only the *other* devices
     * are signed out (`?keep_this_device=true`); without it this one is too, so the caller goes to
     * the login page afterwards. Returns the backend's message, if it sends one.
     */
    async logoutAll(keepThisDevice: boolean): Promise<{ message: string }> {
      const data = await apiClient.post<unknown>(ENDPOINTS.auth.logoutAll, undefined, {
        params: keepThisDevice ? { keep_this_device: true } : undefined,
      })
      return logoutAllAnswerSchema.parse(data)
    },

    /**
     * "Log in as" another user (`POST /auth/switch/{user_id}`): the session cookie becomes theirs.
     * Answers like a sign-in, with a new CSRF token. Needs the cookie login. Never retried.
     */
    async switchUser(userId: string, reason: string): Promise<LoginResponse> {
      const data = await apiClient.post(
        ENDPOINTS.auth.switchUser(userId),
        reason ? { reason } : {},
      )
      return keepCsrfToken(withPinFlag(loginResponseSchema.parse(data)))
    },

    /** Ends a switch (`POST /auth/switch-back`): answers like a sign-in, for the admin. */
    async switchBack(): Promise<LoginResponse> {
      const data = await apiClient.post(ENDPOINTS.auth.switchBack)
      return keepCsrfToken(withPinFlag(loginResponseSchema.parse(data)))
    },

    /**
     * Ends the session server-side (the backend also clears its cookie). The token is passed in
     * because callers clear the local session first, which also forgets it.
     */
    async logout(csrfToken?: string | null): Promise<void> {
      await apiClient.post(ENDPOINTS.auth.logout, undefined, {
        headers: csrfToken ? { 'X-CSRF-Token': csrfToken } : undefined,
      })
    },
  },
  cronJobs: {
    async list(): Promise<CronJobList> {
      return cronJobListSchema.parse(await apiClient.get(ENDPOINTS.cronJobs.list))
    },

    async detail(key: string, params: CronJobDetailParams): Promise<CronJobDetail> {
      const data = await apiClient.get(ENDPOINTS.cronJobs.detail(key), { params })
      return cronJobDetailSchema.parse(data).cron_job
    },
  },
  emailLog: {
    async list(params: EmailLogParams): Promise<EmailLogList> {
      const data = await apiClient.get(ENDPOINTS.emailLog.list, { params })
      return emailLogListSchema.parse(data)
    },

    async types(): Promise<EmailLogType[]> {
      const data = await apiClient.get(ENDPOINTS.emailLog.types)
      return emailLogTypesSchema.parse(data).items
    },

    async detail(id: string | number): Promise<EmailLogDetail> {
      const data = await apiClient.get(ENDPOINTS.emailLog.item(id))
      return emailLogDetailSchema.parse(data).email
    },
  },
  emailTemplates: {
    async list(): Promise<EmailTemplateList> {
      return readEmailTemplateList(await apiClient.get(ENDPOINTS.emailTemplates.list))
    },

    async detail(key: string): Promise<EmailTemplate> {
      return readEmailTemplate(await apiClient.get(ENDPOINTS.emailTemplates.item(key)))
    },

    /** Changes only the fields sent. Never retried. */
    async update(key: string, body: EmailTemplateBody): Promise<{ message: string }> {
      const path = ENDPOINTS.emailTemplates.item(key)
      return readEmailWrite(await apiClient.patch<unknown>(path, body))
    },

    /** The email as it would look with the unsaved fields; nothing is saved or sent. */
    async preview(key: string, body: EmailTemplateBody): Promise<EmailPreview> {
      const path = ENDPOINTS.emailTemplates.preview(key)
      return readEmailPreview(await apiClient.post<unknown>(path, body))
    },

    async test(key: string): Promise<{ message: string }> {
      const path = ENDPOINTS.emailTemplates.test(key)
      return readEmailWrite(await apiClient.post<unknown>(path))
    },

    async reset(key: string): Promise<{ message: string }> {
      const path = ENDPOINTS.emailTemplates.reset(key)
      return readEmailWrite(await apiClient.post<unknown>(path))
    },
  },
}
