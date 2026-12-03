# Configuration v1 (development)

See examples/librarian.json. Top-level schemaVersion, profiles, imagePools and namePools are required. A profile references imagePoolIds, occupation, optional defaults, metadataDictionary, distributions and rules. Each distribution is an array of {value,weight}. Mode demographic-first draws distributions before image selection; otherwise image metadata is authoritative. Rule conditions support all/any/not and equals, notEquals, in, notIn, gt, lt, gte, lte, contains, exists, notExists. Actions currently support assign, selectFromPool and number. Pool entries can have attributes and conditions. A fallbackNamePoolIds chain is checked in order; incompatible entries are excluded, then the original name is used. Duplicate modes use a caller-supplied name list, retry up to 20 times and add a suffix if exhausted. This is not yet the complete specification.

## Import and export

The dashboard offers bundle import with an explicit skip, replace, or rename policy, a change preview, and confirmation. Rename rewrites imported profile image/name pool references and rule action pool IDs; external modules and actor assignments referencing old IDs are not rewritten. Imports are limited to self-contained world bundles or dependencies already in the world bundle. Export copies the current world configuration as JSON. Transfer image assets separately. Never place private information in this public data model: private storage is not implemented; reserved/private field names and non-JSON values are rejected, but arbitrary strings can still contain sensitive text.

See examples/starter.json for ten example occupations and ten ancestries. Replace all sample paths before use.
