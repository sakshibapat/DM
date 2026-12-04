import React, { useEffect, useRef, useState, useMemo } from 'react';
import {
  Search,
  Filter,
  Plus,
  MoreVertical,
  Eye,
  Edit,
  Copy,
  Trash2,
  SlidersHorizontal,
  Columns3,
  Network,
  Download,
  CheckCircle2,
  AlertCircle,
  ShieldAlert,
  FileText,
  Cpu,
  Server,
  Building2,
  Globe2,
  Building,
  Save,
  ArrowUpDown,
  X,
  Clock,
  Shield,
  Layers,
  Upload,
} from 'lucide-react';
import { usePrivacyData } from '../../context/PrivacyDataContext';
import { ImportActivitiesModal } from './ImportActivitiesModal';
import {
  InventoryType,
  StatusType,
  PrivacyRecord,
  ProcessingActivity,
  TSPReference,
  Asset,
  Vendor,
  Entity,
  CONTROLLER_PURPOSES,
  TOMS_OPTIONS,
} from '../../types/privacy';
import {
  DATA_SUBJECT_CATEGORIES,
  CONTROLLED_PERSONAL_DATA_ITEMS,
} from '../../data/personalDataCatalog';
import { StatusBadge, ClassificationBadge, DpaStatusBadge, TagChip } from '../common/Badge';
import { useUserSettings } from '../../context/UserSettingsContext';
import { EmptyState } from '../common/EmptyState';

interface InventoryListViewProps {
  inventoryType: InventoryType;
  onOpenCreateModal: (type: InventoryType) => void;
  onEditRecord: (type: InventoryType, id: string) => void;
}

type NonProcessingInventoryType = Exclude<InventoryType, 'processingActivities'>;
type InventoryColumnDef = { id: string; label: string; defaultVisible: boolean };
type TypeFilterField = { key: string; label: string; options: { value: string; label: string }[] };

const INVENTORY_COLUMN_STORAGE_KEY = 'trimble-privacy-inventory-table-columns-v1';

const INVENTORY_NOUNS: Record<InventoryType, string> = {
  processingActivities: 'Processing Activities',
  tspReferences: 'TSP Products',
  assets: 'Assets',
  vendors: 'Vendors',
  entities: 'Legal Entities',
};

const INVENTORY_COLUMNS: Record<NonProcessingInventoryType, InventoryColumnDef[]> = {
  tspReferences: [
    { id: 'id', label: 'ID', defaultVisible: true },
    { id: 'name', label: 'TSP Product Name', defaultVisible: true },
    { id: 'organizationalUnit', label: 'Organizational Unit', defaultVisible: true },
    { id: 'businessClassification', label: 'Business Classification', defaultVisible: true },
    { id: 'linkedProcessingActivities', label: '# Linked Processing Activities', defaultVisible: true },
    { id: 'linkedAssets', label: '# Linked Assets', defaultVisible: true },
  ],
  assets: [
    { id: 'id', label: 'ID', defaultVisible: true },
    { id: 'name', label: 'Asset Name', defaultVisible: true },
    { id: 'assetType', label: 'Type', defaultVisible: true },
    { id: 'managingOrg', label: 'Managing Organisation', defaultVisible: false },
    { id: 'hostingType', label: 'Hosting Type', defaultVisible: true },
    { id: 'hostingProvider', label: 'Hosting Provider', defaultVisible: false },
    { id: 'location', label: 'Primary Location', defaultVisible: true },
    { id: 'itOwner', label: 'IT Owner', defaultVisible: true },
    { id: 'linkedActivities', label: 'Linked Activities', defaultVisible: true },
    { id: 'status', label: 'Status', defaultVisible: true },
    { id: 'updated', label: 'Last Updated', defaultVisible: true },
  ],
  vendors: [
    { id: 'id', label: 'ID', defaultVisible: true },
    { id: 'name', label: 'Vendor Name', defaultVisible: true },
    { id: 'dpaStatus', label: 'DPA Status', defaultVisible: true },
    { id: 'headquarters', label: 'Headquarters', defaultVisible: true },
    { id: 'certifications', label: 'Certifications', defaultVisible: true },
    { id: 'status', label: 'Status', defaultVisible: true },
    { id: 'updated', label: 'Last Updated', defaultVisible: true },
  ],
  entities: [
    { id: 'id', label: 'ID', defaultVisible: true },
    { id: 'name', label: 'Entity Name', defaultVisible: true },
    { id: 'registrationNumber', label: 'LE #', defaultVisible: true },
    { id: 'location', label: 'Primary Operating Location', defaultVisible: true },
    { id: 'contact', label: 'Representative Contact', defaultVisible: true },
    { id: 'status', label: 'Status', defaultVisible: true },
    { id: 'updated', label: 'Last Updated', defaultVisible: true },
  ],
};

function defaultInventoryColumns(type: NonProcessingInventoryType): Record<string, boolean> {
  return INVENTORY_COLUMNS[type].reduce<Record<string, boolean>>((acc, column) => {
    acc[column.id] = column.defaultVisible;
    return acc;
  }, {});
}

function loadInventoryColumnsByType(): Record<string, Record<string, boolean>> {
  let parsed: Record<string, Record<string, boolean>> = {};
  try {
    parsed = JSON.parse(localStorage.getItem(INVENTORY_COLUMN_STORAGE_KEY) || '{}');
  } catch {
    parsed = {};
  }
  const result: Record<string, Record<string, boolean>> = {};
  (Object.keys(INVENTORY_COLUMNS) as NonProcessingInventoryType[]).forEach(type => {
    const defaults = defaultInventoryColumns(type);
    const saved = parsed[type] || {};
    INVENTORY_COLUMNS[type].forEach(column => {
      if (typeof saved[column.id] === 'boolean') defaults[column.id] = saved[column.id];
    });
    result[type] = defaults;
  });
  return result;
}

const toOptions = (values: string[]) => values.map(value => ({ value, label: value }));

const recordOptions = (records: any[]) =>
  records.map((item: any) => ({ value: item.id, label: item.name ? `${item.id} - ${item.name}` : item.id }));

function matchesTypeFilter(key: string, value: string, record: any): boolean {
  switch (key) {
    case 'tspCategory':
      return record.category === value;
    case 'tspStatus':
      return record.tspStatus === value;
    case 'toms':
      return Array.isArray(record.toms) && record.toms.includes(value);
    case 'linkedAsset':
      return Array.isArray(record.assetIds) && record.assetIds.includes(value);
    case 'assetType':
      return record.assetType === value;
    case 'managingOrg':
      return record.managingOrganisation === value;
    case 'hostingType':
      return record.hostingType === value;
    case 'dataClassification':
      return record.dataClassification === value;
    case 'primaryLocation':
      return (record.primaryHostingLocation || record.hostingLocation) === value;
    case 'linkedActivity':
      return Array.isArray(record.processingActivityIds) && record.processingActivityIds.includes(value);
    case 'dpaStatus':
      return record.dpaStatus === value;
    case 'headquarters':
      return record.headquarters === value;
    case 'certification':
      return Array.isArray(record.securityCertifications) && record.securityCertifications.includes(value);
    case 'jurisdiction':
      return record.jurisdiction === value;
    default:
      return true;
  }
}
const PA_TABLE_COLUMN_STORAGE_KEY = 'trimble-privacy-pa-table-columns-v1';

type ProcessingActivityColumnId =
  | 'id'
  | 'name'
  | 'status'
  | 'role'
  | 'purpose'
  | 'product'
  | 'retention'
  | 'dataProtectionContact'
  | 'createdDate'
  | 'updated';

const PROCESSING_ACTIVITY_COLUMNS: { id: ProcessingActivityColumnId; label: string; defaultVisible: boolean }[] = [
  { id: 'id', label: 'ID', defaultVisible: true },
  { id: 'name', label: 'Processing Activity Name', defaultVisible: true },
  { id: 'status', label: 'Status', defaultVisible: true },
  { id: 'role', label: 'Role', defaultVisible: true },
  { id: 'purpose', label: 'Purpose for Processing', defaultVisible: true },
  { id: 'product', label: 'Product', defaultVisible: true },
  { id: 'retention', label: 'Retention Criteria', defaultVisible: true },
  { id: 'dataProtectionContact', label: 'Data Protection Contact', defaultVisible: true },
  { id: 'createdDate', label: 'Date Created', defaultVisible: true },
  { id: 'updated', label: 'Last Updated', defaultVisible: false },
];

function defaultProcessingActivityColumns(): Record<ProcessingActivityColumnId, boolean> {
  return PROCESSING_ACTIVITY_COLUMNS.reduce((visibility, column) => {
    visibility[column.id] = column.defaultVisible;
    return visibility;
  }, {} as Record<ProcessingActivityColumnId, boolean>);
}

function loadProcessingActivityColumns(): Record<ProcessingActivityColumnId, boolean> {
  const defaults = defaultProcessingActivityColumns();
  try {
    const stored = localStorage.getItem(PA_TABLE_COLUMN_STORAGE_KEY);
    if (!stored) return defaults;
    const parsed = JSON.parse(stored) as Partial<Record<ProcessingActivityColumnId, boolean>>;
    const visibility = { ...defaults };
    PROCESSING_ACTIVITY_COLUMNS.forEach(column => {
      if (typeof parsed[column.id] === 'boolean') visibility[column.id] = parsed[column.id] as boolean;
    });
    return visibility;
  } catch {
    return defaults;
  }
}

export const InventoryListView: React.FC<InventoryListViewProps> = ({
  inventoryType,
  onOpenCreateModal,
  onEditRecord,
}) => {
  const {
    processingActivities,
    tspReferences,
    assets,
    vendors,
    entities,
    deleteRecord,
    duplicateRecord,
    updateRecord,
    setSelectedRecord,
    getRelatedRecords,
    globalSearchQuery,
    getConfiguredOptions,
  } = usePrivacyData();
  const configuredStatuses = getConfiguredOptions(inventoryType, 'statuses');
  const configuredPurposes = getConfiguredOptions('processingActivities', 'controllerPurposes');
  const configuredDataSubjects = getConfiguredOptions('processingActivities', 'dataSubjectCategories');
  const configuredPersonalData = getConfiguredOptions('processingActivities', 'personalDataItems');
  const configuredToms = getConfiguredOptions(inventoryType, 'toms');
  const configuredRoles = getConfiguredOptions('processingActivities', 'roles');

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [riskFilter, setRiskFilter] = useState<string>('all');
  const [attentionOnlyFilter, setAttentionOnlyFilter] = useState(false);
  const [inventoryColumnsByType, setInventoryColumnsByType] = useState<Record<string, Record<string, boolean>>>(loadInventoryColumnsByType);
  const [typeFilters, setTypeFilters] = useState<Record<string, string>>({});
  const [selectedRowIds, setSelectedRowIds] = useState<string[]>([]);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [tableOptionsOpen, setTableOptionsOpen] = useState(false);
  const [paColumns, setPaColumns] = useState<Record<ProcessingActivityColumnId, boolean>>(loadProcessingActivityColumns);
  const tableOptionsRef = useRef<HTMLDivElement>(null);

  // Advanced filters state
  const [advancedFiltersOpen, setAdvancedFiltersOpen] = useState(false);
  const [filterPurpose, setFilterPurpose] = useState('all');
  const [filterDataSubject, setFilterDataSubject] = useState('all');
  const [filterDataCategory, setFilterDataCategory] = useState('all');
  const [filterAsset, setFilterAsset] = useState('all');
  const [filterVendor, setFilterVendor] = useState('all');
  const [filterEntity, setFilterEntity] = useState('all');
  const [filterTSP, setFilterTSP] = useState('all');
  const [filterCountry, setFilterCountry] = useState('all');
  const [filterIntTransfer, setFilterIntTransfer] = useState('all');
  const [filterSafeguard, setFilterSafeguard] = useState('all');
  const [filterRetentionStatus, setFilterRetentionStatus] = useState('all');
  const [filterTOM, setFilterTOM] = useState('all');
  const [filterOwner, setFilterOwner] = useState('all');

  const handleResetAllFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setRoleFilter('all');
    setRiskFilter('all');
    setAttentionOnlyFilter(false);
    setFilterPurpose('all');
    setFilterDataSubject('all');
    setFilterDataCategory('all');
    setFilterAsset('all');
    setFilterVendor('all');
    setFilterEntity('all');
    setFilterTSP('all');
    setFilterCountry('all');
    setFilterIntTransfer('all');
    setFilterSafeguard('all');
    setFilterRetentionStatus('all');
    setFilterTOM('all');
    setFilterOwner('all');
    setTypeFilters({});
  };

  const isAnyFilterActive = useMemo(() => {
    return (
      searchQuery !== '' ||
      statusFilter !== 'all' ||
      roleFilter !== 'all' ||
      riskFilter !== 'all' ||
      attentionOnlyFilter ||
      filterPurpose !== 'all' ||
      filterDataSubject !== 'all' ||
      filterDataCategory !== 'all' ||
      filterAsset !== 'all' ||
      filterVendor !== 'all' ||
      filterEntity !== 'all' ||
      filterTSP !== 'all' ||
      filterCountry !== 'all' ||
      filterIntTransfer !== 'all' ||
      filterSafeguard !== 'all' ||
      filterRetentionStatus !== 'all' ||
      filterTOM !== 'all' ||
      filterOwner !== 'all' ||
      Object.values(typeFilters).some(value => value !== 'all')
    );
  }, [
    searchQuery,
    typeFilters,
    statusFilter,
    roleFilter,
    riskFilter,
    attentionOnlyFilter,
    filterPurpose,
    filterDataSubject,
    filterDataCategory,
    filterAsset,
    filterVendor,
    filterEntity,
    filterTSP,
    filterCountry,
    filterIntTransfer,
    filterSafeguard,
    filterRetentionStatus,
    filterTOM,
    filterOwner,
  ]);
  
  // Sorting State
  const [sortBy, setSortBy] = useState<string>('id');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  // Delete Confirmation State
  const [recordToDelete, setRecordToDelete] = useState<{ id: string; name: string } | null>(null);

  // Get source records according to current inventory
  const currentRecords = useMemo(() => {
    switch (inventoryType) {
      case 'processingActivities':
        return processingActivities;
      case 'tspReferences':
        return tspReferences;
      case 'assets':
        return assets;
      case 'vendors':
        return vendors;
      case 'entities':
        return entities;
    }
  }, [inventoryType, processingActivities, tspReferences, assets, vendors, entities]);

  const getInventoryMetadata = () => {
    switch (inventoryType) {
      case 'processingActivities':
        return {
          title: 'Record of Processing Activities',
          description: 'View and edit all processing activities.',
          icon: FileText,
          accent: 'text-black',
        };
      case 'tspReferences':
        return {
          title: 'TSP Products',
          description: 'Inventory of technology service provider architectures, SaaS engines, and cloud software platforms.',
          icon: Cpu,
          accent: 'text-blue-600',
        };
      case 'assets':
        return {
          title: 'Systems & Assets Inventory',
          description: 'Databases, cloud servers, storage buckets, applications, and physical filing systems housing personal data.',
          icon: Server,
          accent: 'text-black',
        };
      case 'vendors':
        return {
          title: 'Vendors & Processors',
          description: 'Third-party vendors, processors, and sub-processors with signed DPAs and security assessments.',
          icon: Building2,
          accent: 'text-black',
        };
      case 'entities':
        return {
          title: 'Legal Entities',
          description: 'Group corporate entities, subsidiaries, operating establishments, and regional data protection jurisdictions.',
          icon: Globe2,
          accent: 'text-black',
        };
    }
  };

  const metadata = getInventoryMetadata();
  const IconHeader = metadata.icon;

  // Unique owners in current register
  const uniqueOwners = useMemo(() => {
    const list: string[] = [];
    currentRecords.forEach((r: any) => {
      const o = r.owner || r.businessProcessOwner || r.privacyContact || r.dpoContact;
      if (o && o.trim() !== '' && !list.includes(o)) {
        list.push(o);
      }
    });
    return list.sort();
  }, [currentRecords]);

  // Unique countries in active records
  const uniqueCountries = useMemo(() => {
    const list: string[] = [];
    assets.forEach(a => {
      if (a.primaryHostingLocation && !list.includes(a.primaryHostingLocation)) {
        list.push(a.primaryHostingLocation);
      }
    });
    processingActivities.forEach(pa => {
      if (pa.internationalTransferDetails) {
        pa.internationalTransferDetails.forEach(d => {
          if (d.country && !list.includes(d.country)) {
            list.push(d.country);
          }
        });
      }
    });
    vendors.forEach(v => {
      if (v.headquarters && !list.includes(v.headquarters)) {
        list.push(v.headquarters);
      }
    });
    return list.sort();
  }, [assets, processingActivities, vendors]);

  // Filter & Sort records
  const filteredRecords = useMemo(() => {
    const q = (searchQuery || globalSearchQuery).toLowerCase();

    let list = currentRecords.filter((record: any) => {
      // 1. Text Search across name, description, owner, purpose, ID, tags
      const matchesText =
        record.id.toLowerCase().includes(q) ||
        record.name.toLowerCase().includes(q) ||
        (record.description && record.description.toLowerCase().includes(q)) ||
        (record.owner && record.owner.toLowerCase().includes(q)) ||
        (record.purpose && record.purpose.toLowerCase().includes(q)) ||
        (record.tags && record.tags.some((t: string) => t.toLowerCase().includes(q)));

      // 2. Status Filter
      const matchesStatus = statusFilter === 'all' || record.status === statusFilter;

      // 3. Role Filter (for Processing Activities)
      let matchesRole = true;
      if (inventoryType === 'processingActivities' && roleFilter !== 'all') {
        const pa = record as ProcessingActivity;
        matchesRole = pa.role === roleFilter;
      }

      // 4. Risk Filter
      let matchesRisk = true;
      if (inventoryType === 'processingActivities' && riskFilter === 'high') {
        const pa = record as ProcessingActivity;
        matchesRisk = pa.involvesHighRiskData;
      }

      // 5. Attention Filter
      let matchesAttention = true;
      if (attentionOnlyFilter) {
        if (inventoryType === 'processingActivities') {
          const pa = record as ProcessingActivity;
          matchesAttention = !pa.hasRetentionPolicy || !pa.legalBasis || pa.involvesHighRiskData;
        } else if (inventoryType === 'assets') {
          const ast = record as Asset;
          matchesAttention = !ast.owner;
        } else if (inventoryType === 'vendors') {
          const v = record as Vendor;
          matchesAttention = v.dpaStatus !== 'Signed';
        }
      }

      // 6. Purpose Filter
      let matchesPurpose = true;
      if (filterPurpose !== 'all') {
        const purposeVal = record.purpose || '';
        const cats = record.categoriesOfProcessing || [];
        matchesPurpose = purposeVal === filterPurpose || cats.includes(filterPurpose);
      }

      // 7. Data Subject Categories Filter
      let matchesDataSubject = true;
      if (filterDataSubject !== 'all') {
        matchesDataSubject =
          record.dataSubjectCategories && record.dataSubjectCategories.includes(filterDataSubject);
      }

      // 8. Personal Data Category Filter
      let matchesDataCategory = true;
      if (filterDataCategory !== 'all') {
        matchesDataCategory =
          record.personalDataCategories && record.personalDataCategories.includes(filterDataCategory);
      }

      // 9. Asset Relationship Filter
      let matchesAsset = true;
      if (filterAsset !== 'all') {
        matchesAsset = record.assetIds && record.assetIds.includes(filterAsset);
      }

      // 10. Vendor Relationship Filter
      let matchesVendor = true;
      if (filterVendor !== 'all') {
        matchesVendor = record.vendorIds && record.vendorIds.includes(filterVendor);
      }

      // 11. Entity Relationship Filter
      let matchesEntity = true;
      if (filterEntity !== 'all') {
        matchesEntity = record.entityIds && record.entityIds.includes(filterEntity);
      }

      // 12. TSP Product Filter
      let matchesTSP = true;
      if (filterTSP !== 'all') {
        matchesTSP = record.tspIds && record.tspIds.includes(filterTSP);
      }

      // 13. Country / Location Filter
      let matchesCountry = true;
      if (filterCountry !== 'all') {
        if (inventoryType === 'processingActivities') {
          matchesCountry =
            record.internationalTransferDetails &&
            record.internationalTransferDetails.some((d: any) => d.country === filterCountry);
        } else if (inventoryType === 'assets') {
          matchesCountry = record.primaryHostingLocation === filterCountry;
        } else if (inventoryType === 'vendors') {
          matchesCountry = record.headquarters === filterCountry;
        } else if (inventoryType === 'entities') {
          matchesCountry = record.jurisdiction && record.jurisdiction.toLowerCase().includes(filterCountry.toLowerCase());
        }
      }

      // 14. International Transfer Status Filter
      let matchesIntTransfer = true;
      if (filterIntTransfer !== 'all') {
        matchesIntTransfer = record.hasInternationalTransfer === filterIntTransfer;
      }

      // 15. Safeguards Filter
      let matchesSafeguard = true;
      if (filterSafeguard !== 'all') {
        if (inventoryType === 'processingActivities') {
          matchesSafeguard =
            record.internationalTransferDetails &&
            record.internationalTransferDetails.some((d: any) => d.safeguard === filterSafeguard);
        }
      }

      // 16. Retention Status Filter
      let matchesRetentionStatus = true;
      if (filterRetentionStatus !== 'all') {
        const hasPol = !!record.hasRetentionPolicy;
        const hasPer = !!(record.retentionPeriod && record.retentionPeriod.trim() !== '');
        if (filterRetentionStatus === 'Yes') {
          matchesRetentionStatus = hasPol && hasPer;
        } else {
          matchesRetentionStatus = !hasPol || !hasPer;
        }
      }

      // 17. TOMs Filter
      let matchesTOM = true;
      if (filterTOM !== 'all') {
        matchesTOM = record.toms && record.toms.includes(filterTOM);
      }

      // 18. Business Process Owner Filter
      let matchesOwner = true;
      if (filterOwner !== 'all') {
        const o = record.owner || record.businessProcessOwner || record.privacyContact || record.dpoContact || '';
        matchesOwner = o.toLowerCase() === filterOwner.toLowerCase();
      }

      // 19. Inventory-specific Advanced Filters
      const matchesTypeFilters = Object.entries(typeFilters).every(
        ([key, value]: [string, string]) => value === 'all' || matchesTypeFilter(key, value, record),
      );

      return (
        matchesText &&
        matchesStatus &&
        matchesRole &&
        matchesRisk &&
        matchesAttention &&
        matchesPurpose &&
        matchesDataSubject &&
        matchesDataCategory &&
        matchesAsset &&
        matchesVendor &&
        matchesEntity &&
        matchesTSP &&
        matchesCountry &&
        matchesIntTransfer &&
        matchesSafeguard &&
        matchesRetentionStatus &&
        matchesTOM &&
        matchesOwner &&
        matchesTypeFilters
      );
    });

    // Apply Sorting
    const sortValue = (record: any): string | number => {
      // TSP Products: the two relationship counts are computed, not stored on the record
      if (inventoryType === 'tspReferences' && sortBy === 'linkedProcessingActivities') {
        return getRelatedRecords(record.id, 'tspReferences').processingActivities.length;
      }
      if (inventoryType === 'tspReferences' && sortBy === 'linkedAssets') {
        return getRelatedRecords(record.id, 'tspReferences').assets.length;
      }
      const value = record[sortBy];
      if (value === undefined || value === null || value === '') return '';
      return value;
    };

    list = [...list].sort((a: any, b: any) => {
      const valA = sortValue(a);
      const valB = sortValue(b);
      const result =
        typeof valA === 'number' && typeof valB === 'number'
          ? valA - valB
          : String(valA).localeCompare(String(valB), undefined, { numeric: true, sensitivity: 'base' });
      return sortOrder === 'asc' ? result : -result;
    });

    return list;
  }, [
    currentRecords,
    typeFilters,
    searchQuery,
    getRelatedRecords,
    globalSearchQuery,
    statusFilter,
    roleFilter,
    riskFilter,
    attentionOnlyFilter,
    inventoryType,
    sortBy,
    sortOrder,
    filterPurpose,
    filterDataSubject,
    filterDataCategory,
    filterAsset,
    filterVendor,
    filterEntity,
    filterTSP,
    filterCountry,
    filterIntTransfer,
    filterSafeguard,
    filterRetentionStatus,
    filterTOM,
    filterOwner,
  ]);

  // Bulk actions
  const toggleSelectRow = (id: string) => {
    if (selectedRowIds.includes(id)) {
      setSelectedRowIds(selectedRowIds.filter(x => x !== id));
    } else {
      setSelectedRowIds([...selectedRowIds, id]);
    }
  };

  const toggleSelectAll = () => {
    if (selectedRowIds.length === filteredRecords.length) {
      setSelectedRowIds([]);
    } else {
      setSelectedRowIds(filteredRecords.map(r => r.id));
    }
  };

  const handleSaveDraftQuick = (id: string) => {
    updateRecord(inventoryType, id, { status: 'Draft' });
  };

  const handleConfirmDelete = () => {
    if (recordToDelete) {
      deleteRecord(inventoryType, recordToDelete.id);
      setRecordToDelete(null);
    }
  };

  useEffect(() => {
    if (!tableOptionsOpen) return;
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (!tableOptionsRef.current?.contains(event.target as Node)) {
        setTableOptionsOpen(false);
      }
    };
    document.addEventListener('mousedown', closeOnOutsideClick);
    return () => document.removeEventListener('mousedown', closeOnOutsideClick);
  }, [tableOptionsOpen]);

  const visiblePaColumns = useMemo(
    () => PROCESSING_ACTIVITY_COLUMNS.filter(column => paColumns[column.id]),
    [paColumns],
  );

  const updatePaColumns = (next: Record<ProcessingActivityColumnId, boolean>) => {
    setPaColumns(next);
    localStorage.setItem(PA_TABLE_COLUMN_STORAGE_KEY, JSON.stringify(next));
  };

  const togglePaColumn = (columnId: ProcessingActivityColumnId) => {
    updatePaColumns({ ...paColumns, [columnId]: !paColumns[columnId] });
  };

  const setTypeFilter = (key: string, value: string) => {
    setTypeFilters(prev => ({ ...prev, [key]: value }));
  };

  const inventoryColumnVisibility: Record<string, boolean> =
    inventoryType === 'processingActivities'
      ? {}
      : inventoryColumnsByType[inventoryType] ?? defaultInventoryColumns(inventoryType);

  // TSP Products have a fixed column set (the Table options control is removed for them)
  const visibleInventoryColumns: InventoryColumnDef[] =
    inventoryType === 'processingActivities'
      ? []
      : inventoryType === 'tspReferences'
      ? INVENTORY_COLUMNS.tspReferences
      : INVENTORY_COLUMNS[inventoryType].filter(column => inventoryColumnVisibility[column.id]);

  const toggleInventoryColumn = (columnId: string) => {
    if (inventoryType === 'processingActivities') return;
    const current = inventoryColumnsByType[inventoryType] ?? defaultInventoryColumns(inventoryType);
    const updated = { ...inventoryColumnsByType, [inventoryType]: { ...current, [columnId]: !current[columnId] } };
    setInventoryColumnsByType(updated);
    localStorage.setItem(INVENTORY_COLUMN_STORAGE_KEY, JSON.stringify(updated));
  };

  const resetTableOptions = () => {
    if (inventoryType === 'processingActivities') {
      updatePaColumns(defaultProcessingActivityColumns());
      return;
    }
    const updated = { ...inventoryColumnsByType, [inventoryType]: defaultInventoryColumns(inventoryType) };
    setInventoryColumnsByType(updated);
    localStorage.setItem(INVENTORY_COLUMN_STORAGE_KEY, JSON.stringify(updated));
  };

  const tableOptionItems: { id: string; label: string; checked: boolean; onToggle: () => void }[] =
    inventoryType === 'processingActivities'
      ? PROCESSING_ACTIVITY_COLUMNS.map(column => ({
          id: column.id,
          label: column.label,
          checked: paColumns[column.id],
          onToggle: () => togglePaColumn(column.id),
        }))
      : INVENTORY_COLUMNS[inventoryType].map(column => ({
          id: column.id,
          label: column.label,
          checked: Boolean(inventoryColumnVisibility[column.id]),
          onToggle: () => toggleInventoryColumn(column.id),
        }));

  const headquartersValues: string[] = vendors.map((vendor: any) => String(vendor.headquarters ?? '')).filter(Boolean);
  const headquartersOptions = toOptions(Array.from(new Set(headquartersValues)).sort());

  // Options = configured values plus any values already present in the records, so filters match the data
  const optionsWithData = (configured: string[], records: any[], read: (record: any) => unknown) => {
    const values = new Set<string>(configured);
    records.forEach(record => {
      const value = read(record);
      (Array.isArray(value) ? value : [value]).forEach(item => {
        if (typeof item === 'string' && item.trim()) values.add(item);
      });
    });
    return toOptions(Array.from(values));
  };

  const typeFilterFieldsByType: Record<NonProcessingInventoryType, TypeFilterField[]> = {
    tspReferences: [
      { key: 'tspCategory', label: 'TSP Category', options: optionsWithData(getConfiguredOptions('tspReferences', 'categories'), tspReferences, r => r.category) },
      { key: 'tspStatus', label: 'TSP Registration Status', options: optionsWithData(getConfiguredOptions('tspReferences', 'tspStatuses'), tspReferences, r => r.tspStatus) },
      { key: 'toms', label: 'Security Measures (TOMs)', options: optionsWithData(getConfiguredOptions('tspReferences', 'toms'), tspReferences, r => r.toms) },
      { key: 'linkedAsset', label: 'Linked Asset', options: recordOptions(assets) },
    ],
    assets: [
      { key: 'assetType', label: 'Asset Type', options: optionsWithData(getConfiguredOptions('assets', 'assetTypes'), assets, r => r.assetType) },
      { key: 'managingOrg', label: 'Managing Organisation', options: optionsWithData(getConfiguredOptions('assets', 'managingOrganisations'), assets, r => r.managingOrganisation) },
      { key: 'hostingType', label: 'Hosting Type', options: optionsWithData(getConfiguredOptions('assets', 'hostingTypes'), assets, r => r.hostingType) },
      { key: 'dataClassification', label: 'Data Classification', options: optionsWithData(getConfiguredOptions('assets', 'classifications'), assets, r => r.dataClassification) },
      { key: 'primaryLocation', label: 'Primary Location', options: optionsWithData(getConfiguredOptions('assets', 'locations'), assets, r => r.primaryHostingLocation || r.hostingLocation) },
      { key: 'toms', label: 'Security Measures (TOMs)', options: optionsWithData(getConfiguredOptions('assets', 'toms'), assets, r => r.toms) },
      { key: 'linkedActivity', label: 'Linked Processing Activity', options: recordOptions(processingActivities) },
    ],
    vendors: [
      { key: 'dpaStatus', label: 'DPA Status', options: optionsWithData(getConfiguredOptions('vendors', 'dpaStatuses'), vendors, r => r.dpaStatus) },
      { key: 'headquarters', label: 'Headquarters', options: headquartersOptions },
      { key: 'certification', label: 'Certification', options: optionsWithData(getConfiguredOptions('vendors', 'certifications'), vendors, r => r.securityCertifications) },
      { key: 'tspStatus', label: 'TSP Registration Status', options: optionsWithData(getConfiguredOptions('vendors', 'tspStatuses'), vendors, r => r.tspStatus) },
      { key: 'toms', label: 'Security Measures (TOMs)', options: optionsWithData(getConfiguredOptions('vendors', 'toms'), vendors, r => r.toms) },
    ],
    entities: [
      { key: 'jurisdiction', label: 'Jurisdiction', options: optionsWithData(getConfiguredOptions('entities', 'jurisdictions'), entities, r => r.jurisdiction) },
      { key: 'tspStatus', label: 'TSP Registration Status', options: optionsWithData(getConfiguredOptions('entities', 'tspStatuses'), entities, r => r.tspStatus) },
      { key: 'toms', label: 'Security Measures (TOMs)', options: optionsWithData(getConfiguredOptions('entities', 'toms'), entities, r => r.toms) },
    ],
  };

  const typeFilterFields: TypeFilterField[] =
    inventoryType === 'processingActivities' ? [] : typeFilterFieldsByType[inventoryType];

  const { formatDate } = useUserSettings();
  const missingMark = (
    <span
      aria-label="Not provided"
      title="Not provided"
      className="inline-block w-3 h-0.5 rounded-full bg-slate-300 align-middle"
    />
  );

  const plainCell = (key: string, value: any) => (
    <td key={key} className="p-3.5 text-black whitespace-normal">
      {value === undefined || value === null || value === '' ? missingMark : value}
    </td>
  );

  const renderInventoryCell = (columnId: string, record: any, relations: ReturnType<typeof getRelatedRecords>) => {
    switch (columnId) {
      case 'id':
        return (
          <td key={columnId} className="p-3.5 whitespace-nowrap">
            {record.id ? (
              <span className="font-mono text-sm font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                {record.id}
              </span>
            ) : (
              missingMark
            )}
          </td>
        );
      case 'name':
        return (
          <td key={columnId} className="p-3.5 min-w-[240px] whitespace-normal">
            {record.name?.trim() ? (
              <button
                type="button"
                onClick={() => setSelectedRecord({ id: record.id, type: inventoryType })}
                className="text-black hover:text-indigo-600 text-left whitespace-normal block w-full"
                title={record.name}
              >
                {record.name}
              </button>
            ) : (
              missingMark
            )}
          </td>
        );
      case 'status':
        return (
          <td key={columnId} className="p-3.5 whitespace-nowrap">
            {record.status ? <StatusBadge status={record.status} /> : missingMark}
          </td>
        );
      case 'updated':
        return (
          <td key={columnId} className="p-3.5 text-black whitespace-nowrap">
            {formatDate(record.lastModifiedDate) ?? missingMark}
          </td>
        );
      case 'organizationalUnit':
        return plainCell(columnId, record.organizationalUnit);
      case 'businessClassification':
        return plainCell(columnId, record.businessClassification);
      case 'linkedProcessingActivities':
        return plainCell(columnId, relations.processingActivities.length);
      case 'category':
        return plainCell(columnId, record.category);
      case 'version':
        return plainCell(columnId, record.versionOrPlan);
      case 'linkedAssets':
        return plainCell(columnId, relations.assets.length);
      case 'assetType':
        return plainCell(columnId, record.assetType);
      case 'managingOrg':
        return plainCell(columnId, record.managingOrganisation);
      case 'hostingType':
        return plainCell(columnId, record.hostingType);
      case 'hostingProvider':
        return plainCell(columnId, record.hostingProvider);
      case 'location':
        return plainCell(
          columnId,
          inventoryType === 'entities'
            ? record.address || record.jurisdiction
            : record.primaryHostingLocation || record.hostingLocation,
        );
      case 'itOwner':
        return plainCell(columnId, record.itOwner || record.owner);
      case 'linkedActivities':
        return plainCell(columnId, relations.processingActivities.length);
      case 'dpaStatus':
        return (
          <td key={columnId} className="p-3.5 whitespace-nowrap">
            {record.dpaStatus ? <DpaStatusBadge dpaStatus={record.dpaStatus} /> : missingMark}
          </td>
        );
      case 'headquarters':
        return plainCell(columnId, record.headquarters);
      case 'certifications':
        return (
          <td key={columnId} className="p-3.5 whitespace-normal">
            {(record.securityCertifications || []).length > 0 ? (
              <div className="flex flex-wrap gap-1">
                {(record.securityCertifications || []).slice(0, 2).map((cert: string) => (
                  <TagChip key={cert} label={cert} />
                ))}
              </div>
            ) : (
              missingMark
            )}
          </td>
        );
      case 'registrationNumber':
        return plainCell(columnId, record.registrationNumber);
      case 'contact':
        return plainCell(columnId, record.dpoContact);
      default:
        return null;
    }
  };

  const renderProcessingActivityCell = (columnId: ProcessingActivityColumnId, record: any, relations: ReturnType<typeof getRelatedRecords>) => {
    switch (columnId) {
      case 'id':
        return (
          <td key={columnId} className="p-3.5 whitespace-nowrap">
            {record.id ? (
              <span className="font-mono text-sm font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                {record.id}
              </span>
            ) : (
              missingMark
            )}
          </td>
        );
      case 'name':
        return (
          <td key={columnId} className="p-3.5 min-w-[240px] whitespace-normal">
            {record.name?.trim() ? (
              <button
                type="button"
                onClick={() => setSelectedRecord({ id: record.id, type: inventoryType })}
                className="text-black hover:text-indigo-600 text-left whitespace-normal block w-full"
                title={record.name}
              >
                {record.name}
              </button>
            ) : (
              missingMark
            )}
          </td>
        );
      case 'status':
        return (
          <td key={columnId} className="p-3.5 whitespace-nowrap">
            {record.status ? <StatusBadge status={record.status} /> : missingMark}
          </td>
        );
      case 'role': {
        const isController = record.role === 'Controller';
        return (
          <td key={columnId} className="p-3.5 whitespace-nowrap">
            {record.role ? (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${
                  isController
                    ? 'bg-indigo-50 text-indigo-700 border-indigo-200/80'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${isController ? 'bg-indigo-500' : 'bg-emerald-500'}`} />
                {record.role}
              </span>
            ) : (
              missingMark
            )}
          </td>
        );
      }
      case 'purpose':
        return (
          <td key={columnId} className="p-3.5 min-w-[260px] whitespace-normal text-black">
            {record.purpose?.trim() ? record.purpose : missingMark}
          </td>
        );
      case 'product':
        return (
          <td key={columnId} className="p-3.5 min-w-[200px] whitespace-normal">
            {relations.tspReferences.length > 0 ? (
              <div className="flex flex-col gap-0.5">
                {relations.tspReferences.map(tsp => (
                  <span key={tsp.id} className="text-black">{tsp.name}</span>
                ))}
              </div>
            ) : (
              missingMark
            )}
          </td>
        );
      case 'retention':
        return (
          <td key={columnId} className="p-3.5 min-w-[220px] whitespace-normal text-black">
            {record.retentionPeriod?.trim() ? record.retentionPeriod : missingMark}
          </td>
        );
      case 'dataProtectionContact':
        return (
          <td key={columnId} className="p-3.5 min-w-[220px] whitespace-normal text-black">
            {record.dataProtectionContact?.trim() ? record.dataProtectionContact : missingMark}
          </td>
        );
      case 'createdDate':
        return (
          <td key={columnId} className="p-3.5 text-black whitespace-nowrap">
            {formatDate(record.createdDate) ?? missingMark}
          </td>
        );
      case 'updated':
        return (
          <td key={columnId} className="p-3.5 text-black whitespace-nowrap">
            {formatDate(record.lastModifiedDate) ?? missingMark}
          </td>
        );
      default:
        return null;
    }
  };

  return (
    <div className={`p-8 max-w-7xl mx-auto space-y-6 animate-in fade-in duration-200 $h-full flex flex-col`}>
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:flex-wrap md:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center border border-slate-200 shadow-2xs">
            <IconHeader className={`w-5 h-5 ${metadata.accent}`} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-black tracking-tight">{metadata.title}</h1>
            <p className="text-sm text-black mt-0.5 max-w-2xl">{metadata.description}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2">
          {inventoryType === 'processingActivities' && (
            <button
              type="button"
              onClick={() => setIsImportModalOpen(true)}
              className="h-8 px-3 rounded-md border border-slate-300 bg-white text-black text-sm inline-flex items-center hover:bg-slate-50 transition shadow-2xs flex items-center gap-1.5 shrink-0"
            >
              <Upload className="w-4 h-4 text-black" />
              Import Processing Activities
            </button>
          )}

          {/* TSP Products are synchronised from an external source, so they cannot be added manually */}
          {inventoryType !== 'tspReferences' && (
            <button
              type="button"
              onClick={() => onOpenCreateModal(inventoryType)}
              className="h-8 px-3 rounded-md bg-indigo-600 text-white text-sm inline-flex items-center hover:bg-indigo-700 transition shadow-sm flex items-center gap-1.5 shrink-0"
            >
              <Plus className="w-4 h-4" />
              Add {inventoryType === 'processingActivities' ? 'Processing Activity' : 'Record'}
            </button>
          )}
        </div>
      </div>

      {/* Filter & Toolbar Row */}
      <div className="flex flex-col lg:flex-row lg:items-start gap-3 bg-white p-3.5 rounded-lg border border-slate-200 shadow-2xs">
        {/* Search, status, role, sort, table options and advanced filters */}
        <div className={`items-start gap-2 flex-1 min-w-0 grid ${inventoryType === 'processingActivities' ? 'grid-cols-[minmax(0,2fr)_minmax(0,0.9fr)_minmax(0,0.9fr)_minmax(0,1.5fr)_minmax(0,1.1fr)_minmax(0,2fr)]' : inventoryType === 'tspReferences' ? 'grid-cols-[minmax(0,3fr)_minmax(0,1.4fr)]' : 'grid-cols-[minmax(0,2fr)_minmax(0,0.9fr)_minmax(0,1.5fr)_minmax(0,1.1fr)_minmax(0,2fr)]'}`}>
          {/* Search Box */}
          <div className="relative min-w-0">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-black pointer-events-none" />
            <input
              type="text"
              placeholder={`Search ${INVENTORY_NOUNS[inventoryType]}...`}
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full h-8 pl-8 pr-3 text-sm rounded border border-slate-300 focus:outline-none focus:ring-1 focus:ring-indigo-600"
            />
          </div>

          {/* Status Filter (shared with the Advanced Filters panel) */}
          {inventoryType !== 'tspReferences' && (
          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            aria-label="Status"
            className="w-full min-w-0 bg-white border border-slate-300 text-black h-8 text-sm rounded px-2.5 focus:outline-none focus:ring-1 focus:ring-indigo-600"
          >
            <option value="all">All Status</option>
            {configuredStatuses.map(status => (
              <option key={status} value={status}>{status}</option>
            ))}
          </select>
          )}

          {/* Processing Activity Specific Role Filter */}
          {inventoryType === 'processingActivities' && (
            <select
              value={roleFilter}
              onChange={e => setRoleFilter(e.target.value)}
              aria-label="Role"
              className="w-full min-w-0 bg-white border border-slate-300 text-black h-8 text-sm rounded px-2.5 focus:outline-none focus:ring-1 focus:ring-indigo-600"
            >
              <option value="all">All Roles</option>
              {configuredRoles.map(role => (
                <option key={role} value={role}>{role}</option>
              ))}
            </select>
          )}

          {/* Sort Selector */}
          <div className="min-w-0 flex items-center gap-0.5 h-8 pl-1.5 pr-0.5 rounded border border-slate-200 bg-slate-50">
            <span className="text-sm text-black whitespace-nowrap">Sort:</span>
            <select
              value={sortBy}
              onChange={e => setSortBy(e.target.value)}
              className="flex-1 min-w-0 bg-transparent text-sm text-black focus:outline-none cursor-pointer"
            >
              {inventoryType === 'tspReferences' ? (
                // TSP Products can be sorted by every column
                INVENTORY_COLUMNS.tspReferences.map(column => (
                  <option key={column.id} value={column.id}>{column.label}</option>
                ))
              ) : (
                <>
                  <option value="id">ID</option>
                  <option value="name">Name</option>
                  {inventoryType === 'processingActivities' && <option value="role">Role</option>}
                  <option value="status">Status</option>
                  <option value="lastModifiedDate">Last Updated</option>
                </>
              )}
            </select>

            <button
              type="button"
              onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
              className="p-1 flex items-center text-black hover:text-slate-900 transition"
              title={`Sort Direction (${sortOrder.toUpperCase()})`}
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Table Options (per-inventory column visibility) */}
          {inventoryType !== 'tspReferences' && (
          <div className="relative min-w-0" ref={tableOptionsRef}>
            <button
              type="button"
              onClick={() => setTableOptionsOpen(open => !open)}
              aria-expanded={tableOptionsOpen}
              aria-haspopup="menu"
              className={`w-full h-8 px-2.5 rounded text-sm transition inline-flex items-center justify-center gap-1.5 border whitespace-nowrap ${
                tableOptionsOpen
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-black border-slate-300 hover:bg-slate-50'
              }`}
            >
              <Columns3 className="w-3.5 h-3.5" />
              Table options
            </button>
            {tableOptionsOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-1 w-64 rounded-md border border-slate-200 bg-white shadow-lg z-30 p-2"
              >
                <p className="px-2 pt-1 pb-2 text-sm uppercase tracking-wider text-black">
                  Show columns
                </p>
                {tableOptionItems.map(item => (
                  <label
                    key={item.id}
                    className="flex items-center gap-2 rounded px-2 py-1.5 text-sm text-black hover:bg-slate-50 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={item.checked}
                      onChange={item.onToggle}
                      className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    {item.label}
                  </label>
                ))}
                <button
                  type="button"
                  onClick={resetTableOptions}
                  className="mt-1 w-full rounded px-2 py-1.5 text-left text-sm text-black hover:bg-indigo-50"
                >
                  Reset to default preview
                </button>
              </div>
            )}
          </div>
          )}

          {/* Advanced Filters Trigger (furthest right) and result count beneath it. Hidden for TSP Products. */}
          {inventoryType !== 'tspReferences' && (
          <div className="flex flex-col min-w-0 gap-1">
            <button
              type="button"
              onClick={() => setAdvancedFiltersOpen(!advancedFiltersOpen)}
              className={`w-full h-8 px-2.5 rounded text-sm transition inline-flex items-center justify-center gap-1.5 border whitespace-nowrap ${
                advancedFiltersOpen
                  ? 'bg-indigo-600 text-white border-indigo-600 hover:bg-indigo-700'
                  : isAnyFilterActive
                  ? 'bg-indigo-50 text-black border-indigo-300'
                  : 'bg-white text-black border-slate-300 hover:bg-slate-50'
              }`}
            >
              <SlidersHorizontal className={`w-3.5 h-3.5 ${advancedFiltersOpen ? 'text-white' : 'text-black'}`} />
              <span>Advanced Filters</span>
              {isAnyFilterActive && (
                <span className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse ml-0.5" />
              )}
            </button>
            <span className="text-right text-xs whitespace-nowrap text-black">
              {`Showing ${filteredRecords.length} of ${currentRecords.length} ${INVENTORY_NOUNS[inventoryType]}.`}
            </span>
          </div>
          )}
        </div>
      </div>

      {/* Advanced Collapsible Filters Panel */}
      {advancedFiltersOpen && (
        <div className="bg-slate-50 border border-slate-200 p-4 rounded-lg shadow-2xs space-y-4 animate-in fade-in slide-in-from-top-1 duration-200">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
            <div className="flex items-center gap-1.5">
              <SlidersHorizontal className="w-4 h-4 text-black" />
              <h3 className="text-base text-black">Advanced Register Filter Controls</h3>
            </div>
            {isAnyFilterActive && (
              <button
                type="button"
                onClick={handleResetAllFilters}
                className="text-sm text-black hover:text-indigo-800 flex items-center gap-1 bg-white px-2.5 py-1 rounded border border-slate-200 shadow-3xs"
              >
                <X className="w-3 h-3" />
                Reset All Active Filters
              </button>
            )}
          </div>

          <div className="grid grid-cols-3 gap-4">
            {/* Status (shared with the header status filter) */}
            <div className="space-y-1">
              <label className="block text-sm uppercase text-black">Status</label>
              <select
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded px-2 py-1 text-sm focus:ring-1 focus:ring-indigo-500"
              >
                <option value="all">All Status</option>
                {configuredStatuses.map(status => (
                  <option key={status} value={status}>{status}</option>
                ))}
              </select>
            </div>

            {inventoryType === 'processingActivities' ? (
              <>
                {/* Role (shared with the header role filter) */}
                <div className="space-y-1">
                  <label className="block text-sm uppercase text-black">Role</label>
                  <select
                    value={roleFilter}
                    onChange={e => setRoleFilter(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded px-2 py-1 text-sm focus:ring-1 focus:ring-indigo-500"
                  >
                    <option value="all">All Roles</option>
                    {configuredRoles.map(role => (
                      <option key={role} value={role}>{role}</option>
                    ))}
                  </select>
                </div>

                {/* Purpose of Processing */}
                <div className="space-y-1">
                  <label className="block text-sm uppercase text-black">Purpose of Processing</label>
                  <select
                    value={filterPurpose}
                    onChange={e => setFilterPurpose(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded px-2 py-1 text-sm focus:ring-1 focus:ring-indigo-500"
                  >
                    <option value="all">All Purposes</option>
                    {configuredPurposes.map(p => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>

                {/* Data Subject Category */}
                <div className="space-y-1">
                  <label className="block text-sm uppercase text-black">Data Subject Category</label>
                  <select
                    value={filterDataSubject}
                    onChange={e => setFilterDataSubject(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded px-2 py-1 text-sm focus:ring-1 focus:ring-indigo-500"
                  >
                    <option value="all">All Subject Categories</option>
                    {configuredDataSubjects.map(cat => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>

                {/* Personal Data Category */}
                <div className="space-y-1">
                  <label className="block text-sm uppercase text-black">Personal Data Category</label>
                  <select
                    value={filterDataCategory}
                    onChange={e => setFilterDataCategory(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded px-2 py-1 text-sm focus:ring-1 focus:ring-indigo-500"
                  >
                    <option value="all">All Personal Data Items</option>
                    {configuredPersonalData.map(item => (
                      <option key={item} value={item}>{item}</option>
                    ))}
                  </select>
                </div>
              </>
            ) : (
              typeFilterFields.map(field => (
                <div key={field.key} className="space-y-1">
                  <label className="block text-sm uppercase text-black">{field.label}</label>
                  <select
                    value={typeFilters[field.key] ?? 'all'}
                    onChange={e => setTypeFilter(field.key, e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded px-2 py-1 text-sm focus:ring-1 focus:ring-indigo-500"
                  >
                    <option value="all">All {field.label}</option>
                    {field.options.map(option => (
                      <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                  </select>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Main Content: Table */}
      {filteredRecords.length === 0 ? (
        inventoryType === 'tspReferences' ? (
          <EmptyState
            title={`No ${metadata.title} found`}
            description="Try adjusting your search query or status filters. TSP Products are synchronised from the external source system."
          />
        ) : (
          <EmptyState
            title={`No ${metadata.title} found`}
            description="Try adjusting your search query, status filters, or create a new inventory record."
            actionLabel="Create Record"
            onAction={() => onOpenCreateModal(inventoryType)}
          />
        )
      ) : (
        <div className="bg-white rounded-lg border border-slate-200 shadow-2xs flex flex-col flex-1 min-h-0">
          <div className="overflow-auto flex-1 min-h-0 rounded-lg">
            <table className={`w-full text-left text-sm text-black border-collapse ${inventoryType === 'processingActivities' ? 'min-w-[1500px]' : ''}`}>
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-black uppercase text-sm tracking-wider">
                  <th className="sticky top-0 z-10 bg-slate-50 p-3.5 w-8">
                    <input
                      type="checkbox"
                      checked={selectedRowIds.length === filteredRecords.length && filteredRecords.length > 0}
                      onChange={toggleSelectAll}
                      className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                  </th>
                  {inventoryType === 'processingActivities'
                    ? visiblePaColumns.map(column => (
                        <th key={column.id} className="sticky top-0 z-10 bg-slate-50 p-3.5">{column.label}</th>
                      ))
                    : visibleInventoryColumns.map(column => (
                        <th key={column.id} className="sticky top-0 z-10 bg-slate-50 p-3.5">{column.label}</th>
                      ))}
                  {inventoryType !== 'tspReferences' && (
                    <th className="sticky top-0 z-10 bg-slate-50 p-3.5 text-right">Actions</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRecords.map((record: any) => {
                  const isSelected = selectedRowIds.includes(record.id);
                  const relations = getRelatedRecords(record.id, inventoryType);

                  return (
                    <tr
                      key={record.id}
                      className={`hover:bg-slate-50/80 transition ${isSelected ? 'bg-indigo-50/30' : ''}`}
                    >
                      <td className="p-3.5">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectRow(record.id)}
                          className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        />
                      </td>

                      {inventoryType === 'processingActivities'
                        ? visiblePaColumns.map(column => renderProcessingActivityCell(column.id, record, relations))
                        : visibleInventoryColumns.map(column => renderInventoryCell(column.id, record, relations))}

                      {inventoryType !== 'tspReferences' && (
                      <td className="p-3.5 text-right relative">
                        <div className="flex items-center justify-end gap-1">
                          {/* TSP Products have no edit screen: changes come from the external source sync */}
                          {inventoryType !== 'tspReferences' && (
                            <button
                              type="button"
                              onClick={() => onEditRecord(inventoryType, record.id)}
                              className="group p-1 rounded text-black hover:bg-slate-100 transition"
                              title="Edit Record"
                            >
                              <Edit className="w-[15.4px] h-[15.4px] group-hover:stroke-[#051329] group-hover:text-[#051329]" />
                            </button>
                          )}
                          {inventoryType !== 'tspReferences' && (
                            <button
                              type="button"
                              onClick={() => setRecordToDelete({ id: record.id, name: record.name })}
                              className="group p-1 rounded text-black hover:bg-slate-100 transition"
                              title="Delete Record"
                            >
                              <Trash2 className="w-[15.4px] h-[15.4px] group-hover:stroke-[#051329] group-hover:text-[#051329]" />
                            </button>
                          )}
                        </div>
                      </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* STYLED DELETE CONFIRMATION MODAL */}
      {recordToDelete && (
        <div className="fixed inset-0 z-60 bg-slate-950/60 backdrop-blur-2xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl p-6 max-w-md w-full shadow-2xl border border-slate-200 space-y-4 animate-in zoom-in-95 duration-150">
            <div className="flex items-center gap-3 text-black">
              <div className="p-2.5 bg-rose-100 rounded-lg">
                <Trash2 className="w-6 h-6" />
              </div>
              <div>
                <h4 className="text-base text-black">Delete Record Confirmation</h4>
                <p className="text-sm text-black">{recordToDelete.id}</p>
              </div>
            </div>

            <p className="text-sm text-black leading-relaxed">
              Are you sure you want to permanently delete <strong>"{recordToDelete.name}"</strong>? This will remove the record from your enterprise RoPA registry and clear its relationship links.
            </p>

            <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setRecordToDelete(null)}
                className="px-4 py-2 rounded-md border border-slate-300 text-sm text-black hover:bg-slate-100 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-md bg-rose-600 text-white text-sm hover:bg-rose-700 transition shadow-sm"
              >
                Delete Record
              </button>
            </div>
          </div>
        </div>
      )}

      {/* OneTrust Import Workflow Modal */}
      <ImportActivitiesModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
      />
    </div>
  );
};

