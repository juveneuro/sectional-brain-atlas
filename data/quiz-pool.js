/* Quiz question pool: which structures are asked at each level.
   Names must match the region names in data/regions.js. Move a name between lists to change its level.
   easy = cortex and large landmarks, medium = deep nuclei / ventricles / limbic, hard = small or obscure structures.
   confusable = structures that overlap or contain each other; they are never offered together as
   answer + wrong option in one question (e.g. "Cerebellum" would also be right when the Vermis is shown). */
window.QUIZ_POOL = {
  easy: [
    'Orbitofrontal Cortex', 'Longitudinal Fissure', 'Lateral Fissure', 'Central Sulcus', 'Precentral Gyrus',
    'Postcentral Gyrus', 'Cingulate Gyrus', 'Insula', 'Temporal Lobes', 'Calcarine Fissure',
    'Corpus Callosum', 'Lateral Ventricles', 'Thalamus', 'Cerebellum', 'Pons', 'Medulla'
  ],
  medium: [
    'Caudate Nucleus', 'Putamen', 'Globus Pallidus', 'Internal Capsule', 'External Capsule',
    'Hippocampus', 'Amygdala', 'Fornix', 'Septum Pellucidum', 'Third Ventricle', 'Fourth Ventricle',
    'Cerebral Aqueduct', 'Hypothalamus', 'Optic Chiasm', 'Optic Tract', 'Optic Nerve', 'Vermis', 'Uncus',
    'Choroid Plexus', 'Cingulum', 'Crus Cerebri', 'Cerebral Peduncles', 'Basilar Pons', 'Substantia Nigra',
    'Red Nucleus', 'Mammillary Bodies', 'Anterior Cerebral Artery', 'Middle Cerebral Artery'
  ],
  hard: [
    'Claustrum', 'Nucleus Accumbens', 'Subthalamic Nucleus', 'Lateral Geniculate Nucleus',
    'Medial Geniculate Nucleus', 'Interthalamic Adhesion', 'Mammillothalamic Tract', 'Anterior Commissure',
    'Posterior Commissure', 'Interventricular Foramen', 'Infundibulum', 'Pineal Gland', 'Interpeduncular Fossa',
    'Superior Colliculus', 'Inferior Colliculus', 'Superior Cerebellar Peduncle', 'Middle Cerebellar Peduncle',
    'Inferior Cerebellar Peduncle', 'Cerebellar Tonsil', 'Dentate Nucleus', 'Medial Lemniscus',
    'Locus Coeruleus', 'Pyramids', 'Corticospinal Fibers', 'Optic Radiations', 'Olfactory Tract',
    'Posterior Communicating Artery', 'Posterior Cerebral Artery', 'Internal Carotid Artery', 'Basilar Artery'
  ],
  confusable: [
    ['Pons', 'Basilar Pons', 'Corticospinal Fibers', 'Medial Lemniscus'],
    ['Crus Cerebri', 'Cerebral Peduncles', 'Corticospinal Fibers', 'Substantia Nigra'],
    ['Medulla', 'Pyramids', 'Corticospinal Fibers', 'Inferior Cerebellar Peduncle'],
    ['Cerebellum', 'Vermis', 'Cerebellar Tonsil', 'Dentate Nucleus'],
    ['Temporal Lobes', 'Uncus', 'Hippocampus', 'Amygdala'],
    ['Thalamus', 'Lateral Geniculate Nucleus', 'Medial Geniculate Nucleus', 'Interthalamic Adhesion'],
    ['Cingulate Gyrus', 'Cingulum'],
    ['Lateral Fissure', 'Insula'],
    ['Hypothalamus', 'Mammillary Bodies', 'Infundibulum']
  ]
};
