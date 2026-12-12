export const RUTAS = {
  LOGIN: '/auth-gate',
  NEGOCIOS: '/hub-nodes-9x',
  DASHBOARD: '/core-metrics',
  CAJA: '/ops-cash-drawer',
  VENTAS: '/ops-ledger',
  VENTA_NUEVA: '/ops-pos-terminal',
  COMPRAS: '/sup-inbound',
  PRODUCTOS: '/inv-catalog',
  PRODUCTO_NUEVO: '/inv-catalog/add',
  PRODUCTO_EDITAR: (id = ':id') => `/inv-catalog/mod/${id}`,
  CLIENTES: '/crm-clients',
  KARDEX_REPORTES: '/ops-kardex-reports',
  USUARIOS: '/iam-directory',
  MI_TIENDA: '/tenant-profile',
  PERFIL: '/acct-self',
  ADMINISTRACION: '/sys-audit-root',
  ACERCA_DE: '/sys-about-info'
}
