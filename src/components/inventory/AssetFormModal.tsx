import React, { useState, useEffect } from 'react';
import { X, Save, Server, Shield, Network, Building2, AlertCircle } from 'lucide-react';
import { usePrivacyData } from '../../context/PrivacyDataContext';
import { Asset, StatusType, DataClassification } from '../../types/privacy';
import { SecurityMeasuresSection, withSavedOtherEntry, getOtherEntries } from '../common/SecurityMeasuresSection';
import { SearchableRelationshipSelector } from '../common/SearchableRelationshipSelector';
import { SearchableSelect } from '../common/SearchableSelect';

interface AssetFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  recordIdToEdit?: string | null;
}

// Field set follows the "Assets" section of the Data Mapping schema:
// Asset Name, Type, Managing Organisation, Related TSP Product Reference, IT Owner, Description,
// Hosting Type, Hosting Provider, Primary Hosting Location, Additional Hosting Locations,
// TOMs, Related Processing Activities, Related Vendors.
export const AssetFormModal: React.FC<AssetFormModalProps> = ({
  isOpen,
  onClose,
  recordIdToEdit,
}) => {
  const {
    assets,
    processingActivities,
    vendors,
    tspReferences,
    addRecord,
    updateRecord,
    getConfiguredOptions,
  } = usePrivacyData();

  const isEdit = Boolean(recordIdToEdit);
  const existingAsset = isEdit ? assets.find(asset => asset.id === recordIdToEdit) : undefined;
  const assetTypeOptions = getConfiguredOptions(
    'assets',
    'assetTypes',
    existingAsset?.assetType ? [existingAsset.assetType] : []
  );
  const managingOrganisationOptions = getConfiguredOptions(
    'assets',
    'managingOrganisations',
    existingAsset?.managingOrganisation ? [existingAsset.managingOrganisation] : []
  );
  const hostingTypeOptions = getConfiguredOptions(
    'assets',
    'hostingTypes',
    existingAsset?.hostingType ? [existingAsset.hostingType] : []
  );
  const hostingProviderOptions = getConfiguredOptions(
    'assets',
    'hostingProviders',
    existingAsset?.hostingProvider ? [existingAsset.hostingProvider] : []
  );
  const locationOptions = getConfiguredOptions(
    'assets',
    'locations',
    existingAsset?.primaryHostingLocation ? [existingAsset.primaryHostingLocation] : []
  );
  const tomOptions = getConfiguredOptions('assets', 'toms', existingAsset?.toms || []);

  // Form state fields
  const [name, setName] = useState('');
  const [assetType, setAssetType] = useState<string>(assetTypeOptions[0]);
  const [managingOrganisation, setManagingOrganisation] = useState<string>(managingOrganisationOptions[0]);
  const [customManagingOrganisation, setCustomManagingOrganisation] = useState('');
  const [itOwner, setItOwner] = useState('');
  const [description, setDescription] = useState('');
  const [hostingType, setHostingType] = useState<string>(hostingTypeOptions[0]);
  const [customHostingType, setCustomHostingType] = useState('');
  const [hostingProvider, setHostingProvider] = useState<string>(hostingProviderOptions[0]);
  const [customHostingProvider, setCustomHostingProvider] = useState('');
  const [primaryHostingLocation, setPrimaryHostingLocation] = useState<string>(locationOptions[0]);
  const [additionalHostingLocations, setAdditionalHostingLocations] = useState<string[]>([]);

  // Security Measures State (TOMs)
  const [toms, setToms] = useState<string[]>(
    ['Encryption at rest', 'Encryption in transit'].filter(item => tomOptions.includes(item))
  );
  // Relationship state
  const [processingActivityIds, setProcessingActivityIds] = useState<string[]>([]);
  const [vendorIds, setVendorIds] = useState<string[]>([]);
  const [tspIds, setTspIds] = useState<string[]>([]);

  // Active form section tab
  const [activeTab, setActiveTab] = useState<'overview' | 'hosting' | 'security' | 'relationships'>('overview');

  // Validation errors
  const [errors, setErrors] = useState<{ [key: string]: string }>({});

  // Populate data when editing an existing Asset
  useEffect(() => {
    if (isEdit && recordIdToEdit) {
      const existing = assets.find(a => a.id === recordIdToEdit);
      if (existing) {
        setName(existing.name || '');
        setDescription(existing.description || '');
        setItOwner(existing.itOwner || existing.owner || '');

        // Type: legacy values stay selectable so existing records are not altered on open
        setAssetType(existing.assetType || assetTypeOptions[0]);

        // Managing Org lookup vs custom
        if (existing.managingOrganisation && managingOrganisationOptions.includes(existing.managingOrganisation)) {
          setManagingOrganisation(existing.managingOrganisation);
          setCustomManagingOrganisation('');
        } else if (existing.managingOrganisation) {
          setManagingOrganisation('Other');
          setCustomManagingOrganisation(existing.managingOrganisation);
        } else {
          setManagingOrganisation(managingOrganisationOptions[0]);
        }

        // Hosting Type lookup vs custom
        if (existing.hostingType && hostingTypeOptions.includes(existing.hostingType)) {
          setHostingType(existing.hostingType);
          setCustomHostingType('');
        } else if (existing.hostingType) {
          setHostingType('Other');
          setCustomHostingType(existing.hostingType);
        } else {
          setHostingType(hostingTypeOptions[0]);
        }

        // Hosting Provider lookup vs custom
        if (existing.hostingProvider && hostingProviderOptions.includes(existing.hostingProvider)) {
          setHostingProvider(existing.hostingProvider);
          setCustomHostingProvider('');
        } else if (existing.hostingProvider) {
          setHostingProvider('Other');
          setCustomHostingProvider(existing.hostingProvider);
        } else {
          setHostingProvider(hostingProviderOptions[0]);
        }

        // Locations
        setPrimaryHostingLocation(existing.primaryHostingLocation || locationOptions[0]);
        setAdditionalHostingLocations(existing.additionalHostingLocations || []);

        // TOMs
        setToms(withSavedOtherEntry(existing.toms || [], existing.tomsOther));

        // Relationships
        setVendorIds(existing.vendorIds || []);
        setTspIds(existing.tspIds || []);

        // Compute PA relationships connected to this asset
        const linkedPaIds = existing.processingActivityIds || [];
        const reversePaIds = processingActivities
          .filter(pa => (pa.assetIds || []).includes(existing.id))
          .map(pa => pa.id);
        const combinedPaIds = Array.from(new Set([...linkedPaIds, ...reversePaIds]));
        setProcessingActivityIds(combinedPaIds);
      }
    } else {
      // Reset form defaults for new record
      setName('');
      setDescription('');
      setAssetType(assetTypeOptions[0]);
      setManagingOrganisation(managingOrganisationOptions[0]);
      setCustomManagingOrganisation('');
      setItOwner('');
      setHostingType(hostingTypeOptions[0]);
      setCustomHostingType('');
      setHostingProvider(hostingProviderOptions[0]);
      setCustomHostingProvider('');
      setPrimaryHostingLocation(locationOptions[0]);
      setAdditionalHostingLocations([]);
      setToms(
        ['Encryption at rest', 'Encryption in transit', 'Role Based Access Controls']
          .filter(item => tomOptions.includes(item))
      );
      setProcessingActivityIds([]);
      setVendorIds([]);
      setTspIds([]);
      setErrors({});
    }
  }, [isOpen, isEdit, recordIdToEdit, assets, processingActivities]);

  if (!isOpen) return null;

  const validate = () => {
    const newErrors: { [key: string]: string } = {};

    if (!name.trim()) {
      newErrors.name = 'Asset Name is required';
    }

    if (managingOrganisation === 'Other' && !customManagingOrganisation.trim()) {
      newErrors.managingOrganisation = 'Please specify custom Managing Organisation';
    }

    if (hostingType === 'Other' && !customHostingType.trim()) {
      newErrors.hostingType = 'Please specify custom Hosting Type';
    }

    if (hostingProvider === 'Other' && !customHostingProvider.trim()) {
      newErrors.hostingProvider = 'Please specify custom Hosting Provider';
    }

    if (!primaryHostingLocation) {
      newErrors.primaryHostingLocation = 'Primary Hosting Location is required';
    }

    if (toms.includes('Other') && getOtherEntries(toms, tomOptions).length === 0) {
      newErrors.toms = 'Save at least one "Other" security measure';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    const finalManagingOrg = managingOrganisation === 'Other' ? customManagingOrganisation : managingOrganisation;
    const finalHostingType = hostingType === 'Other' ? customHostingType : hostingType;
    const finalHostingProvider = hostingProvider === 'Other' ? customHostingProvider : hostingProvider;

    // Only fields in the form are written, so fields outside the schema keep their stored values on edit
    const payload: Partial<Omit<Asset, 'id' | 'createdDate' | 'lastModifiedDate'>> = {
      name: name.trim(),
      description: description.trim(),
      assetType,
      managingOrganisation: finalManagingOrg,
      itOwner: itOwner.trim(),
      owner: itOwner.trim(),
      hostingType: finalHostingType,
      hostingProvider: finalHostingProvider,
      primaryHostingLocation,
      additionalHostingLocations,
      hostingLocation: `${finalHostingProvider} (${primaryHostingLocation})`,
      toms,
      tomsOther: '',
      processingActivityIds,
      vendorIds,
      tspIds,
      lastModifiedBy: 'Current User',
    };

    if (isEdit && recordIdToEdit) {
      updateRecord('assets', recordIdToEdit, payload as Partial<Asset>);
    } else {
      addRecord('assets', {
        ...payload,
        status: 'Approved' as StatusType,
        dataClassification: 'Confidential' as DataClassification,
        createdBy: 'Current User',
        vendorIds,
        tspIds,
      } as Omit<Asset, 'id' | 'createdDate' | 'lastModifiedDate'>);
    }

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-2xs animate-in fade-in duration-150">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">

        {/* Modal Header */}
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-emerald-100 rounded-lg text-emerald-700">
              <Server className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                {isEdit ? `Edit Asset: ${name || recordIdToEdit}` : 'Register New Asset'}
              </h2>
              <p className="text-xs text-slate-500">
                System, application, database, storage bucket, or physical asset record.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-lg transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Section Navigation Tabs */}
        <div className="flex items-center border-b border-slate-200 bg-slate-50/50 px-6 gap-6">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`py-3 text-xs font-semibold border-b-2 flex items-center gap-2 transition ${
              activeTab === 'overview'
                ? 'border-emerald-600 text-emerald-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Server className="w-4 h-4" />
            1. Asset Overview
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('hosting')}
            className={`py-3 text-xs font-semibold border-b-2 flex items-center gap-2 transition ${
              activeTab === 'hosting'
                ? 'border-emerald-600 text-emerald-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Building2 className="w-4 h-4" />
            2. Hosting & Infrastructure
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('security')}
            className={`py-3 text-xs font-semibold border-b-2 flex items-center gap-2 transition ${
              activeTab === 'security'
                ? 'border-emerald-600 text-emerald-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Shield className="w-4 h-4" />
            3. Security Measures (TOMs)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('relationships')}
            className={`py-3 text-xs font-semibold border-b-2 flex items-center gap-2 transition ${
              activeTab === 'relationships'
                ? 'border-emerald-600 text-emerald-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Network className="w-4 h-4" />
            4. Inventory Relationships ({processingActivityIds.length + vendorIds.length + tspIds.length})
          </button>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">

          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-5 animate-in fade-in duration-150">

              {/* Asset Name */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                  Asset Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="e.g. Customer Relationship Management Database"
                  className={`w-full px-3 py-2 text-sm rounded-md border ${
                    errors.name ? 'border-rose-500 focus:ring-rose-500' : 'border-slate-300 focus:ring-emerald-500'
                  } focus:outline-none focus:ring-2`}
                />
                {errors.name && <p className="text-xs text-rose-600 mt-1">{errors.name}</p>}
              </div>

              {/* Type & Managing Organisation */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                    Type <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={assetType}
                    onChange={e => setAssetType(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    {assetTypeOptions.map(t => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                    Managing Organisation <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={managingOrganisation}
                    onChange={e => setManagingOrganisation(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    {managingOrganisationOptions.map(org => (
                      <option key={org} value={org}>
                        {org === 'Other' ? 'Other (Custom Organisation)' : org}
                      </option>
                    ))}
                  </select>
                </div>

                {managingOrganisation === 'Other' && (
                  <div className="md:col-span-2">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                      Specify Custom Organisation <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={customManagingOrganisation}
                      onChange={e => setCustomManagingOrganisation(e.target.value)}
                      placeholder="Enter custom organisation name"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                    {errors.managingOrganisation && (
                      <p className="text-xs text-rose-600 mt-1">{errors.managingOrganisation}</p>
                    )}
                  </div>
                )}
              </div>

              {/* IT Owner */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                  IT Owner
                </label>
                <input
                  type="text"
                  value={itOwner}
                  onChange={e => setItOwner(e.target.value)}
                  placeholder="e.g. John Doe (Lead IT Admin)"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder="Detailed description of the asset function, stored data categories, architecture, and purpose..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

            </div>
          )}

          {/* TAB 2: HOSTING & INFRASTRUCTURE */}
          {activeTab === 'hosting' && (
            <div className="space-y-5 animate-in fade-in duration-150">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Hosting Type */}
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                    Hosting Type <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={hostingType}
                    onChange={e => setHostingType(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    {hostingTypeOptions.map(ht => (
                      <option key={ht} value={ht}>
                        {ht === 'Other' ? 'Other (Custom Hosting Type)' : ht}
                      </option>
                    ))}
                  </select>
                </div>

                {hostingType === 'Other' && (
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                      Specify Custom Hosting Type <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={customHostingType}
                      onChange={e => setCustomHostingType(e.target.value)}
                      placeholder="Enter custom hosting type"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                    {errors.hostingType && (
                      <p className="text-xs text-rose-600 mt-1">{errors.hostingType}</p>
                    )}
                  </div>
                )}

                {/* Hosting Provider */}
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                    Hosting Provider <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={hostingProvider}
                    onChange={e => setHostingProvider(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    {hostingProviderOptions.map(hp => (
                      <option key={hp} value={hp}>
                        {hp === 'Other' ? 'Other (Custom Hosting Provider)' : hp}
                      </option>
                    ))}
                  </select>
                </div>

                {hostingProvider === 'Other' && (
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                      Specify Custom Hosting Provider <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={customHostingProvider}
                      onChange={e => setCustomHostingProvider(e.target.value)}
                      placeholder="Enter custom hosting provider"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                    {errors.hostingProvider && (
                      <p className="text-xs text-rose-600 mt-1">{errors.hostingProvider}</p>
                    )}
                  </div>
                )}
              </div>

              {/* Primary Hosting Location */}
              <div>
                <label
                  htmlFor="asset-primary-hosting-location"
                  className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1"
                >
                  Primary Hosting Location <span className="text-rose-500">*</span>
                </label>
                <SearchableSelect
                  id="asset-primary-hosting-location"
                  options={locationOptions.map(loc => ({ value: loc, label: loc }))}
                  value={primaryHostingLocation}
                  onChange={loc => {
                    // A country cannot be both the primary and an additional location
                    setPrimaryHostingLocation(loc);
                    setAdditionalHostingLocations(prev => prev.filter(l => l !== loc));
                  }}
                  placeholder="Type to search countries..."
                />
                {errors.primaryHostingLocation && (
                  <p className="text-xs text-rose-600 mt-1">{errors.primaryHostingLocation}</p>
                )}
              </div>

              {/* Additional Hosting Locations: search all countries, add several, remove each with its X */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                  Additional Hosting Locations
                </label>
                <SearchableSelect
                  id="asset-additional-hosting-locations"
                  options={locationOptions
                    .filter(loc => loc !== primaryHostingLocation && !additionalHostingLocations.includes(loc))
                    .map(loc => ({ value: loc, label: loc }))}
                  value=""
                  onChange={loc => {
                    if (loc) {
                      setAdditionalHostingLocations(prev => (prev.includes(loc) ? prev : [...prev, loc]));
                    }
                  }}
                  placeholder="Type to search countries..."
                />
                <div className="flex flex-wrap gap-1.5 mt-2">
                    {additionalHostingLocations.length === 0 ? (
                      <span className="text-xs text-slate-400 italic">No additional locations selected</span>
                    ) : (
                      additionalHostingLocations.map(loc => (
                        <span
                          key={loc}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-emerald-50 text-emerald-800 text-xs font-semibold border border-emerald-200"
                        >
                          {loc}
                          <button
                            type="button"
                            onClick={() =>
                              setAdditionalHostingLocations(prev => prev.filter(l => l !== loc))
                            }
                            className="hover:text-emerald-950 p-0.5"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))
                    )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: SECURITY MEASURES (TOMs) */}
          {activeTab === 'security' && (
            <div className="animate-in fade-in duration-150">
              <SecurityMeasuresSection
                showTspRegistration={false}
                toms={toms}
                onTomsChange={setToms}
                tomOptions={tomOptions}
              />
            </div>
          )}

          {/* TAB 4: RELATIONSHIPS */}
          {activeTab === 'relationships' && (
            <div className="space-y-6 animate-in fade-in duration-150">
              <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-900 leading-relaxed">
                Establish bidirectional links to Processing Activities, Vendors, and TSP Products. Relationships are synchronized automatically across all linked inventories.
              </div>

              {/* Related Processing Activities */}
              <SearchableRelationshipSelector
                label="Related Processing Activities"
                targetInventoryType="processingActivities"
                availableItems={processingActivities}
                selectedIds={processingActivityIds}
                onChange={setProcessingActivityIds}
                helperText="Processing activities that store, process, or transmit data through this asset."
              />

              {/* Related Vendors */}
              <SearchableRelationshipSelector
                label="Related Vendors & Processors"
                targetInventoryType="vendors"
                availableItems={vendors}
                selectedIds={vendorIds}
                onChange={setVendorIds}
                helperText="Third-party vendor entities maintaining or operating this asset infrastructure."
              />

              {/* Related TSP Products */}
              <SearchableRelationshipSelector
                label="Related TSP Products"
                targetInventoryType="tspReferences"
                availableItems={tspReferences}
                selectedIds={tspIds}
                onChange={setTspIds}
                helperText="Technology platforms or product references associated with this asset."
              />
            </div>
          )}

        </form>

        {/* Modal Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
          <div className="text-xs text-slate-500 font-medium">
            {Object.keys(errors).length > 0 && (
              <span className="text-rose-600 flex items-center gap-1 font-semibold">
                <AlertCircle className="w-4 h-4" /> Please fix validation errors before saving.
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-200/60 rounded-md transition"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              className="px-5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-md shadow-2xs transition flex items-center gap-1.5"
            >
              <Save className="w-4 h-4" />
              {isEdit ? 'Update Asset Record' : 'Save Asset Record'}
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
