declare module 'omelette' {
  interface CompletionContext {
    reply: (suggestions: string[]) => void;
    [key: string]: any;
  }

  interface Omelette {
    on(event: string, ...args: any[]): void;
    init(): void;
    setupShellInitFile(shell: string): string;
  }

  function omelette(template: string): Omelette;

  export = omelette;
}
