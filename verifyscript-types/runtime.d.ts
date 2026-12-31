// The two functions of src/services/runtime.ts that src/utils/user-location.ts imports. The real file
// reaches most of the application, and none of it has a contract. No verified function calls these two.
export declare function isDesktopRuntime(): boolean;
export declare function toApiUrl(path: string): string;
