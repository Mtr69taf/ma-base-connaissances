/* Le coffre : la clé de lecture du dépôt privé, chiffrée avec le mot de passe du site.
   Sans le mot de passe, le fichier vault-data.js est inutilisable. */

const Vault = (() => {
  const ITERATIONS = 600000;
  const encode = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)));
  const decode = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));

  async function keyFrom(password, salt, iterations) {
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey(
      { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
      base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'],
    );
  }

  return {
    /* content : { repo, token } */
    async seal(content, password) {
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const key = await keyFrom(password, salt, ITERATIONS);
      const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(content)));
      return { iterations: ITERATIONS, salt: encode(salt), iv: encode(iv), data: encode(data) };
    },

    /* Renvoie le contenu, ou null si le mot de passe est faux. */
    async open(vault, password) {
      const key = await keyFrom(password, decode(vault.salt), vault.iterations);
      try {
        const data = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: decode(vault.iv) }, key, decode(vault.data));
        return JSON.parse(new TextDecoder().decode(data));
      } catch { return null; }
    },
  };
})();

async function sha256(text) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join('');
}
