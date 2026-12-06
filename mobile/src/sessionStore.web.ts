export async function getItemAsync(key:string) {
  return localStorage.getItem(key) ?? sessionStorage.getItem(key);
}
export async function setItemAsync(key:string,value:string) {
  sessionStorage.removeItem(key);
  if (value.startsWith('resident:')) localStorage.setItem(key,value);
  else { localStorage.removeItem(key); sessionStorage.setItem(key,value); }
}
export async function deleteItemAsync(key:string) {
  localStorage.removeItem(key);
  sessionStorage.removeItem(key);
}
