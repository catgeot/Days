export function isQaToolkitInsertPreviewFixtureEnabled() {
  return (
    import.meta.env.DEV || import.meta.env.VITE_GATEO_QA_TOOLKIT_INSERT_PREVIEW === '1'
  );
}