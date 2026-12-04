// Configurable Lookup Lists and Centrally Managed Location Catalogs for Asset Inventory

export const MANAGING_ORGANISATION_OPTIONS = [
  'Trimble Digital Transformation & Cloud Services',
  'Trimble Enterprise IT & Infrastructure',
  'Trimble Infrastructure Division',
  'Trimble Field Systems',
  'Trimble Connected Operations',
  'Trimble Software Solutions',
  'Global Customer Support & Success',
  'Global Corporate & Shared Services',
] as const;

// Asset schema: Type. "Other" is not part of the schema, so the form does not offer it.
export const ASSET_TYPE_OPTIONS = [
  'Physical Storage',
  'Trimble-owned/hosted application',
  'Third party tool/service',
] as const;

// Asset schema: Hosting Type. "Other" is appended in the inventory configuration.
export const HOSTING_TYPE_OPTIONS = ['SaaS/Cloud', 'On-prem'] as const;

// Asset schema: Hosting Provider. "Other" is appended in the inventory configuration.
export const HOSTING_PROVIDER_OPTIONS = ['AWS', 'Google Cloud', 'Microsoft Azure', 'Trimble'] as const;
