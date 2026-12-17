/* Region categories for the "Filter" dropdown. A structure may belong to more than one category.
   Names must match the region names in data/regions.js. wiki = Wikipedia article used for the
   category's Wikimedia Commons image (see tools/build-images.js). Edit freely. */
window.REGION_CATEGORIES = [
  { name: 'Cortex', wiki: 'Cerebral cortex', regions: [
    'Orbitofrontal Cortex', 'Insula', 'Precentral Gyrus', 'Postcentral Gyrus', 'Central Sulcus',
    'Lateral Fissure', 'Calcarine Fissure', 'Longitudinal Fissure', 'Temporal Lobes', 'Cingulate Gyrus', 'Uncus'] },
  { name: 'Basal ganglia', wiki: 'Basal ganglia', regions: [
    'Caudate Nucleus', 'Putamen', 'Globus Pallidus', 'Nucleus Accumbens', 'Claustrum',
    'Subthalamic Nucleus', 'Substantia Nigra'] },
  { name: 'Limbic system', wiki: 'Limbic lobe', regions: [   // "Limbic system" article's lead image is a book cover
    'Hippocampus', 'Amygdala', 'Fornix', 'Mammillary Bodies', 'Mammillothalamic Tract',
    'Cingulate Gyrus', 'Cingulum', 'Uncus'] },
  { name: 'Diencephalon', wiki: 'Diencephalon', regions: [
    'Thalamus', 'Hypothalamus', 'Interthalamic Adhesion', 'Lateral Geniculate Nucleus',
    'Medial Geniculate Nucleus', 'Pineal Gland', 'Infundibulum'] },
  { name: 'Ventricles & CSF', wiki: 'Ventricular system', regions: [
    'Lateral Ventricles', 'Third Ventricle', 'Fourth Ventricle', 'Cerebral Aqueduct',
    'Interventricular Foramen', 'Choroid Plexus', 'Septum Pellucidum'] },
  { name: 'White matter', wiki: 'White matter', regions: [
    'Corpus Callosum', 'Internal Capsule', 'External Capsule', 'Anterior Commissure',
    'Posterior Commissure', 'Corticospinal Fibers', 'Optic Radiations', 'Medial Lemniscus'] },
  { name: 'Brainstem', wiki: 'Brainstem', regions: [
    'Crus Cerebri', 'Cerebral Peduncles', 'Red Nucleus', 'Substantia Nigra', 'Superior Colliculus',
    'Inferior Colliculus', 'Interpeduncular Fossa', 'Pons', 'Basilar Pons', 'Medulla', 'Pyramids',
    'Locus Coeruleus'] },
  { name: 'Cerebellum', wiki: 'Cerebellum', regions: [
    'Cerebellum', 'Vermis', 'Cerebellar Tonsil', 'Dentate Nucleus', 'Superior Cerebellar Peduncle',
    'Middle Cerebellar Peduncle', 'Inferior Cerebellar Peduncle'] },
  { name: 'Visual & olfactory', wiki: 'Visual system', regions: [
    'Optic Nerve', 'Optic Chiasm', 'Optic Tract', 'Olfactory Tract'] },
  { name: 'Vessels', wiki: 'Circle of Willis', regions: [
    'Anterior Cerebral Artery', 'Middle Cerebral Artery', 'Posterior Cerebral Artery',
    'Posterior Communicating Artery', 'Internal Carotid Artery', 'Basilar Artery'] }
];
