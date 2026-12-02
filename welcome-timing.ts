export function waitForWelcome() {
  return new Promise<void>((resolve) => setTimeout(resolve, 2000));
}