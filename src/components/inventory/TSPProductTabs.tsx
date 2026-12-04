import React from 'react';
import { usePrivacyData } from '../../context/PrivacyDataContext';
import { TSPReference } from '../../types/privacy';
import { SearchableRelationshipSelector } from '../common/SearchableRelationshipSelector';

// Same label and value styling as the processing activity overview
const OverviewField: React.FC<{ label: string; value?: string }> = ({ label, value }) => (
  <div>
    <span className="block mb-1 text-[15px] font-bold text-black">{label}</span>
    <span className="text-black break-words">{value && value.trim() ? value : '-'}</span>
  </div>
);

interface TSPTabProps {
  record: TSPReference;
}

/** Overview tab for TSP Products. Records are synchronised from the external source, so these are read-only. */
export const TSPBasicInformation: React.FC<TSPTabProps> = ({ record }) => (
  <div className="space-y-6 text-sm">
    <div className="space-y-3">
      <h4 className="text-[15px] font-bold text-black">Basic Information</h4>
      <div className="bg-white p-4 rounded-lg border border-slate-200 grid grid-cols-2 gap-4">
        <OverviewField label="TSP Product Name" value={record.name} />
        <OverviewField label="TSP Product ID" value={record.tspReference} />
        <OverviewField label="Organizational Unit" value={record.organizationalUnit} />
        <OverviewField label="Type" value={record.productType} />
        <OverviewField label="Business Classification" value={record.businessClassification} />
        <OverviewField label="Owner" value={record.owner} />
        <OverviewField label="Security Representative" value={record.securityRepresentative} />
        <OverviewField label="Users" value={record.users} />
        <OverviewField label="Lifecycle" value={record.lifecycle} />
        <OverviewField label="Impact" value={record.impact} />
        <OverviewField label="Strategy" value={record.strategy} />
      </div>
    </div>
  </div>
);

/** Inventory Relationships tab for TSP Products. The linked records are the only editable part. */
export const TSPInventoryRelationships: React.FC<TSPTabProps> = ({ record }) => {
  const { processingActivities, assets, vendors, entities, getRelatedRecords, updateTspLinks } = usePrivacyData();
  const related = getRelatedRecords(record.id, 'tspReferences');

  return (
    <div className="space-y-6 text-sm">
      <div className="space-y-3">
        <h4 className="text-[15px] font-bold text-black">Inventory Relationships</h4>
        <div className="bg-white p-4 rounded-lg border border-slate-200 space-y-4">
          <SearchableRelationshipSelector
            label="Linked Processing Activities"
            labelClassName="block text-[15px] font-bold text-black"
            targetInventoryType="processingActivities"
            availableItems={processingActivities}
            selectedIds={related.processingActivities.map(p => p.id)}
            onChange={ids => updateTspLinks(record.id, 'processingActivities', ids)}
          />
          <SearchableRelationshipSelector
            label="Linked Assets"
            labelClassName="block text-[15px] font-bold text-black"
            targetInventoryType="assets"
            availableItems={assets}
            selectedIds={related.assets.map(a => a.id)}
            onChange={ids => updateTspLinks(record.id, 'assets', ids)}
          />
          <SearchableRelationshipSelector
            label="Linked Vendors"
            labelClassName="block text-[15px] font-bold text-black"
            targetInventoryType="vendors"
            availableItems={vendors}
            selectedIds={related.vendors.map(v => v.id)}
            onChange={ids => updateTspLinks(record.id, 'vendors', ids)}
          />
          <SearchableRelationshipSelector
            label="Linked Entities"
            labelClassName="block text-[15px] font-bold text-black"
            targetInventoryType="entities"
            availableItems={entities}
            selectedIds={related.entities.map(e => e.id)}
            onChange={ids => updateTspLinks(record.id, 'entities', ids)}
          />
        </div>
      </div>
    </div>
  );
};
