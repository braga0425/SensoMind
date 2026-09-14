// tipagens para os assets do runtime WASM do MediaPipe (alias @mediapipe-wasm)
declare module '@mediapipe-wasm/vision_wasm_internal.js' {
  // factory emscripten (MODULARIZE) que instancia o módulo WASM
  const ModuleFactory: (moduleArg?: Record<string, unknown>) => Promise<unknown>;
  export default ModuleFactory;
}

declare module '@mediapipe-wasm/vision_wasm_internal.wasm?url' {
  const url: string;
  export default url;
}
