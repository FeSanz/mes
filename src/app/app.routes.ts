import { Routes } from '@angular/router';
import { AuthGuard } from './guards/auth.guard';
import { DashboardGuard } from './guards/dashboard.guard';
import { sessionStartGuard } from './guards/session-start.guard';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'login',
    pathMatch: 'full'
  },
  {
    path: 'fusion_connection',
    loadComponent: () => import('./integrations/fusion/connection/connection.page').then(m => m.ConnectionPage),
    canActivate: [AuthGuard]
  },
  {
    path: 'organizations',
    loadComponent: () => import('./integrations/fusion/modules/organizations/organizations.page').then(m => m.OrganizationsPage),
    canActivate: [AuthGuard]
  },
  {
    path: 'shifts',
    loadComponent: () => import('./integrations/fusion/modules/shifts/shifts.page').then(m => m.ShiftsPage),
    canActivate: [AuthGuard]
  },
  {
    path: 'resources',
    loadComponent: () => import('./integrations/fusion/modules/resources/resources.page').then(m => m.ResourcesPage),
    canActivate: [AuthGuard]
  },
  {
    path: 'items',
    loadComponent: () => import('./integrations/fusion/modules/items/items.page').then(m => m.ItemsPage),
    canActivate: [AuthGuard]
  },
  {
    path: 'wo',
    loadComponent: () => import('./integrations/fusion/modules/wo/wo.page').then(m => m.WoPage),
    canActivate: [AuthGuard]
  },
  {
    // Tablero (2026-12-05): /dashboard/7 con sesión; /dashboard/<uuid> = enlace compartido de solo lectura
    path: 'dashboard/:groupId',
    loadComponent: () => import('./production/monitoring/monitoring.page').then(m => m.MonitoringPage),
    canActivate: [DashboardGuard],
    data: { perm: ['dashboards', 'view'], dashboardParam: 'groupId' }
  },
  {
    // Vista general: todos los tableros en tarjetas (y a dónde se llega sin tableros). 2026-12-07
    path: 'dashboards',
    loadComponent: () => import('./production/dashboards/dashboards.page').then(m => m.DashboardsPage),
    canActivate: [AuthGuard],
    data: { perm: ['dashboards', 'view'] }
  },
  // Dirección anterior: los favoritos y enlaces guardados siguen sirviendo
  { path: 'monitoring/:groupId', redirectTo: 'dashboard/:groupId', pathMatch: 'full' },
  {
    path: 'devices',
    loadComponent: () => import('./production/devices/devices.page').then(m => m.DevicesPage),
    canActivate: [AuthGuard],
    data: { perm: ['devices', 'view'] }
  },
  {
    path: 'settings/users',
    loadComponent: () => import('./settings/users/users.page').then(m => m.UsersPage),
    canActivate: [AuthGuard],
    data: { perm: ['users', 'view'] }
  },
  {
    path: 'test',
    loadComponent: () => import('./test/test.page').then(m => m.TestPage),
    canActivate: [AuthGuard]
  },
  {
    path: 'login',
    canActivate: [sessionStartGuard],
    loadComponent: () => import('./login/login.page').then(m => m.LoginPage)
  },
  {
    path: 'solicitar-acceso', // solicitud de acceso pública (2026-12-08), sin sesión
    loadComponent: () => import('./request-access/request-access.page').then(m => m.RequestAccessPage)
  },
  {
    path: 'solicitar-acceso/:token', // enlace del correo para confirmar la solicitud
    loadComponent: () => import('./request-access/request-access.page').then(m => m.RequestAccessPage)
  },
  {
    path: 'settings/access-requests', // solicitudes de acceso (solo plataforma; el backend lo valida)
    loadComponent: () => import('./settings/access-requests/access-requests.page').then(m => m.AccessRequestsPage),
    canActivate: [AuthGuard]
  },
  {
    path: 'reset-password/:token', // enlace del correo: crear o cambiar la contraseña (sin sesión)
    loadComponent: () => import('./reset-password/reset-password.page').then(m => m.ResetPasswordPage)
  },
  {
    path: 'settings/user',
    loadComponent: () => import('./settings/user/user.page').then(m => m.UserPage),
    canActivate: [AuthGuard]
  },
  {
    path: 'fusion_production',
    loadComponent: () => import('./integrations/fusion/monitoring/production/production.page').then(m => m.ProductionPage),
    canActivate: [AuthGuard]
  },
  {
    path: 'alerts',
    loadComponent: () => import('./integrations/modules/alerts/alerts.page').then(m => m.AlertsPage),
    canActivate: [AuthGuard],
    data: { perm: ['events', 'view'] }
  },
  {
    path: 'events',
    loadComponent: () => import('./integrations/modules/events/events.page').then(m => m.EventsPage),
    canActivate: [AuthGuard]
  },
  {
    path: 'failures',
    loadComponent: () => import('./integrations/modules/failures/failures.page').then(m => m.FailuresPage),
    canActivate: [AuthGuard],
    data: { perm: ['maintenance', 'view'] }
  },
  {
    path: 'machines',
    loadComponent: () => import('./settings/registros/machines/machines.page').then(m => m.MachinesPage),
    canActivate: [AuthGuard]
  },
  {
    path: 'dispatch_transaction',
    loadComponent: () => import('./integrations/fusion/dispatchs/transaction/transaction.page').then(m => m.TransactionPage)
  },
  {
    path: 'setup-page',
    loadComponent: () => import('./setup-page/setup-page.page').then(m => m.SetupPagePage)
  },
  {
    path: 'select-location-modal',
    loadComponent: () => import('./select-location-modal/select-location-modal.page').then(m => m.SelectLocationModalPage)
  },
  {
    path: 'costs',
    loadComponent: () => import('./integrations/fusion/monitoring/costs/costs.page').then(m => m.CostsPage)
  },
  {
    path: 'production-campaign',
    loadComponent: () => import('./integrations/fusion/modules/production-campaign/production-campaign.page').then(m => m.ProductionCampaignPage)
  },
  {
    path: 'wc',
    loadComponent: () => import('./integrations/fusion/modules/wc/wc.page').then(m => m.WcPage)
  },
  {
    path: 'kpis',
    loadComponent: () => import('./integrations/modules/kpis/kpis.page').then(m => m.KpisPage),
    canActivate: [AuthGuard],
    data: { perm: ['maintenance', 'view'] }
  },
  {
    path: 'grid-data',
    loadComponent: () => import('./settings/registros/grid-data/grid-data.page').then(m => m.GridDataPage)
  },
  {
    path: 'RegShifts',
    loadComponent: () => import('./settings/registros/shifts/shifts.page').then(m => m.ShiftsPage)
  },
  {
    path: 'work-centers',
    loadComponent: () => import('./settings/registros/work-centers/work-centers.page').then(m => m.WorkCentersPage)
  },
  {
    path: 'RegOrganizations',
    loadComponent: () => import('./settings/registros/organizations/organizations.page').then(m => m.OrganizationsPage)
  },
  {
    path: 'RegItems',
    loadComponent: () => import('./settings/registros/items/items.page').then(m => m.ItemsPage)
  },
  {
    path: 'alert-history',
    loadComponent: () => import('./integrations/modules/alert-history/alert-history.page').then(m => m.AlertHistoryPage)
  },
  {
    path: 'verification-codes',
    loadComponent: () => import('./settings/verification-codes/verification-codes.page').then( m => m.VerificationCodesPage)
  },
  {
    path: 'work-orders',
    loadComponent: () => import('./settings/registros/work-orders/work-orders.page').then( m => m.WorkOrdersPage)
  },
  {
    path: 'settings', // la pantalla Ajustes se quitó (2026-12-04): sus interruptores viven en Perfil
    redirectTo: 'settings/user', pathMatch: 'full'
  },
  {
    path: 'settings/usage', // consumo de datos (solo SuperAdmin; la página y el backend lo validan)
    loadComponent: () => import('./settings/usage/usage.page').then(m => m.UsagePage),
    canActivate: [AuthGuard]
  },
  {
    path: 'settings/ai-connector', // conector MCP (2026-12-10; cambios por permiso desde 2026-12-12); la página y el backend validan permisos
    loadComponent: () => import('./settings/ai-connector/ai-connector.page').then(m => m.AiConnectorPage),
    canActivate: [AuthGuard]
  },
  {
    path: 'api-docs',
    loadComponent: () => import('./settings/api-docs/api-docs.page').then(m => m.ApiDocsPage),
    canActivate: [AuthGuard],
    data: { perm: ['api', 'view'] }
  },
  {
    path: 'historical-details',
    loadComponent: () => import('./production/historical-details/historical-details.page').then( m => m.HistoricalDetailsPage),
    canActivate: [AuthGuard],
    data: { perm: ['history', 'view'] }
  },
  {
    path: 'movil',
    loadComponent: () => import('./integrations/fusion/dispatchs/movil/movil.page').then( m => m.MovilPage)
  }


];
