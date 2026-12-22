/**
 * Shared ICE lookup helpers for the admin Vérificateur.
 * Loaded via require() inside router handlers (JSVM isolated scopes).
 */

function authRole(auth) {
  if (!auth) return ''
  try {
    if (typeof auth.get === 'function') {
      return String(auth.get('role') || '')
    }
  } catch (err) {
    // fall through
  }
  try {
    return String(auth.role || '')
  } catch (err) {
    return ''
  }
}

function requireAdminAuth(e) {
  const auth = e.auth || (e.requestInfo() ? e.requestInfo().auth : null)
  if (authRole(auth) !== 'admin') {
    throw new ForbiddenError('Accès réservé aux administrateurs.')
  }
}

function asList(value) {
  if (!value) return []
  if (Array.isArray(value)) return value
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (!trimmed) return []
    try {
      const parsed = JSON.parse(trimmed)
      return asList(parsed)
    } catch (err) {
      return [trimmed]
    }
  }
  if (typeof value.length === 'number') {
    const out = []
    for (let i = 0; i < value.length; i++) {
      out.push(value[i])
    }
    return out
  }
  return []
}

function readJsonBody(e) {
  try {
    const data = new DynamicModel({
      ice: '',
      ices: [],
    })
    e.bindBody(data)
    return {
      ice: data.ice,
      ices: asList(data.ices),
    }
  } catch (err) {
    try {
      const body = e.requestInfo().body || {}
      return {
        ice: body.ice || '',
        ices: asList(body.ices),
      }
    } catch (err2) {
      return { ice: '', ices: [] }
    }
  }
}

function normalizeIce(raw) {
  return String(raw || '').replace(/\D/g, '')
}

function decodeHtml(value) {
  return String(value || '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
}

function stripTags(html) {
  return decodeHtml(String(html || '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()
}

function firstMatch(text, patterns) {
  for (let i = 0; i < patterns.length; i++) {
    const match = text.match(patterns[i])
    if (match && match[1]) return stripTags(match[1])
  }
  return ''
}

function emptyCompany() {
  return {
    nom: '',
    status: '',
    province: '',
    tribunal: '',
    activite: '',
    forme_juridique: '',
  }
}

function normalizeFormeKey(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '')
}

function normalizeFormeJuridique(value) {
  const raw = String(value || '').trim()
  if (!raw) return ''
  const key = normalizeFormeKey(raw)
  if (!key) return ''
  if (
    key.indexOf('sarlau') !== -1 ||
    (key.indexOf('sarl') !== -1 && key.indexOf('associeunique') !== -1)
  ) {
    return 'SARLAU'
  }
  if (key === 'sarl' || key.indexOf('sarl') !== -1) return 'SARL'
  if (
    key.indexOf('sasau') !== -1 ||
    key.indexOf('sasu') !== -1 ||
    (key.indexOf('sas') !== -1 && key.indexOf('associeunique') !== -1)
  ) {
    return 'SASAU'
  }
  if (key === 'sas' || key.indexOf('sas') !== -1) return 'SAS'
  if (key.indexOf('cooperativ') !== -1) return 'Coopérative'
  if (key.indexOf('autoentrepreneur') !== -1 || key === 'ae') return 'Auto-entrepreneur'
  if (key === 'snc' || key.indexOf('nomcollectif') !== -1) return 'SNC'
  return 'Autre'
}

function formeFromWeliproMeta(meta) {
  const parts = String(meta || '')
    .split('·')
    .map(function (part) {
      return part.trim()
    })
    .filter(Boolean)
  if (parts.length < 2) return ''
  return normalizeFormeJuridique(parts[1])
}

function cookieHeader(jar) {
  const parts = []
  for (const key in jar) {
    if (!Object.prototype.hasOwnProperty.call(jar, key)) continue
    parts.push(key + '=' + jar[key])
  }
  return parts.join('; ')
}

function mergeResponseCookies(existing, cookies) {
  const jar = Object.assign({}, existing || {})
  if (!cookies) return jar
  for (const key in cookies) {
    if (!Object.prototype.hasOwnProperty.call(cookies, key)) continue
    const item = cookies[key]
    if (item == null) continue
    if (typeof item === 'string') {
      jar[key] = item
      continue
    }
    if (item.value != null) jar[key] = String(item.value)
  }
  return jar
}

function responseBodyText(res) {
  if (!res) return ''
  if (typeof res.raw === 'string' && res.raw) return res.raw
  try {
    return toString(res.body)
  } catch (err) {
    return String(res.body || '')
  }
}

function httpGet(url, headers, cookieJar) {
  const jar = cookieJar || {}
  const merged = Object.assign({}, headers || {})
  const cookie = cookieHeader(jar)
  if (cookie) merged.Cookie = cookie

  const res = $http.send({
    url: url,
    method: 'GET',
    headers: merged,
    timeout: 25,
  })
  return {
    statusCode: res.statusCode,
    body: responseBodyText(res),
    json: res.json,
    cookies: mergeResponseCookies(jar, res.cookies),
  }
}

function httpPostForm(url, form, headers, cookieJar) {
  const jar = cookieJar || {}
  const parts = []
  for (const key in form) {
    if (!Object.prototype.hasOwnProperty.call(form, key)) continue
    parts.push(encodeURIComponent(key) + '=' + encodeURIComponent(String(form[key] ?? '')))
  }
  const merged = Object.assign(
    {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    headers || {},
  )
  const cookie = cookieHeader(jar)
  if (cookie) merged.Cookie = cookie

  const res = $http.send({
    url: url,
    method: 'POST',
    headers: merged,
    body: parts.join('&'),
    timeout: 25,
  })
  return {
    statusCode: res.statusCode,
    body: responseBodyText(res),
    json: res.json,
    cookies: mergeResponseCookies(jar, res.cookies),
  }
}

function lookupIceMaroc(ice) {
  const source = 'icemaroc.com'
  try {
    const home = httpGet('https://www.icemaroc.com/', {
      'User-Agent': 'Mozilla/5.0 (compatible; BeatrizVerifier/1.0)',
      Accept: 'text/html',
    })
    if (home.statusCode < 200 || home.statusCode >= 400) {
      return { found: false, source: source, error: 'Page ICE Maroc inaccessible (' + home.statusCode + ')' }
    }

    const tokenMatch = home.body.match(/X-ICE-Token["']?\s*:\s*["']([a-f0-9]+)["']/i)
    if (!tokenMatch) {
      return { found: false, source: source, error: 'Jeton ICE Maroc introuvable' }
    }

    const search = httpGet(
      'https://www.icemaroc.com/api/search.php?query=' + encodeURIComponent(ice),
      {
        'User-Agent': 'Mozilla/5.0 (compatible; BeatrizVerifier/1.0)',
        Accept: 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
        'X-ICE-Token': tokenMatch[1],
        Referer: 'https://www.icemaroc.com/',
      },
      home.cookies,
    )
    if (search.statusCode < 200 || search.statusCode >= 400) {
      return { found: false, source: source, error: 'Recherche ICE Maroc refusée (' + search.statusCode + ')' }
    }

    let data = search.json
    if (data == null) {
      try {
        data = JSON.parse(search.body)
      } catch (err) {
        return { found: false, source: source, error: 'Réponse ICE Maroc invalide' }
      }
    }

    if (data && data.error) {
      return { found: false, source: source, error: String(data.error) }
    }
    if (!Array.isArray(data) || data.length === 0) {
      return { found: false, source: source }
    }

    const company = data[0] || {}
    const tribunal = company.ville_rc ? String(company.ville_rc) : ''
    return {
      found: true,
      source: source,
      company: {
        nom: String(company.raison_sociale || ''),
        status: String(company.etat || company.status || ''),
        province: tribunal,
        tribunal: tribunal,
        activite: String(company.activite || ''),
        forme_juridique: '',
      },
    }
  } catch (err) {
    return { found: false, source: source, error: String(err) }
  }
}

function lookupManagePro(ice) {
  const source = 'managepro.ma'
  try {
    const home = httpGet('https://www.managepro.ma/companylookup', {
      'User-Agent': 'Mozilla/5.0 (compatible; BeatrizVerifier/1.0)',
      Accept: 'text/html',
    })
    if (home.statusCode < 200 || home.statusCode >= 400) {
      return { found: false, source: source, error: 'Page ManagePro inaccessible (' + home.statusCode + ')' }
    }

    const tokenMatch = home.body.match(/name="_token"\s+value="([^"]+)"/i)
    if (!tokenMatch) {
      return { found: false, source: source, error: 'Jeton ManagePro introuvable' }
    }

    const search = httpPostForm(
      'https://www.managepro.ma/companylookupjson',
      {
        _token: tokenMatch[1],
        thevalue: ice,
      },
      {
        'User-Agent': 'Mozilla/5.0 (compatible; BeatrizVerifier/1.0)',
        Accept: 'text/html,application/json',
        Origin: 'https://www.managepro.ma',
        Referer: 'https://www.managepro.ma/companylookup',
      },
      home.cookies,
    )
    if (search.statusCode < 200 || search.statusCode >= 400) {
      return { found: false, source: source, error: 'Recherche ManagePro refusée (' + search.statusCode + ')' }
    }

    if (/Aucune entreprise trouvée/i.test(search.body)) {
      return { found: false, source: source }
    }

    const blockMatch = search.body.match(/<article class="cl-card cl-result[\s\S]*?<\/article>/i)
    if (!blockMatch) {
      return { found: false, source: source }
    }

    const block = blockMatch[0]
    const nom = firstMatch(block, [/<h3 class="cl-result-title">([\s\S]*?)<\/h3>/i])
    const status =
      firstMatch(block, [/<span class="cl-badge[^"]*cl-badge-ok[^"]*">([\s\S]*?)<\/span>/i]) ||
      firstMatch(block, [/<span class="cl-badge[^"]*">([\s\S]*?)<\/span>/i])
    const rc = firstMatch(block, [/<dt>RC<\/dt>\s*<dd>[\s\S]*?<span class="cl-val[^"]*">([\s\S]*?)<\/span>/i])
    const activite = firstMatch(block, [
      /<dt>Activité<\/dt>[\s\S]*?<span class="cl-activite"[^>]*>([\s\S]*?)<\/span>/i,
    ])

    let tribunal = ''
    let province = ''
    if (rc) {
      const parts = rc
        .split(/—|-/)
        .map(function (p) {
          return p.trim()
        })
        .filter(Boolean)
      if (parts.length >= 2) {
        tribunal = parts[parts.length - 1]
        province = tribunal
      } else {
        tribunal = rc
        province = rc
      }
    }

    if (!nom) {
      return { found: false, source: source }
    }

    return {
      found: true,
      source: source,
      company: {
        nom: nom,
        status: status,
        province: province,
        tribunal: tribunal,
        activite: activite,
        forme_juridique: '',
      },
    }
  } catch (err) {
    return { found: false, source: source, error: String(err) }
  }
}

function lookupWelipro(ice) {
  const source = 'welipro.com'
  try {
    const suggest = httpGet('https://maroc.welipro.com/suggest?q=' + encodeURIComponent(ice), {
      'User-Agent': 'Mozilla/5.0 (compatible; BeatrizVerifier/1.0)',
      Accept: 'application/json',
    })
    if (suggest.statusCode < 200 || suggest.statusCode >= 400) {
      return { found: false, source: source, error: 'Suggestion Welipro refusée (' + suggest.statusCode + ')' }
    }

    let payload = suggest.json
    if (payload == null) {
      try {
        payload = JSON.parse(suggest.body)
      } catch (err) {
        return { found: false, source: source, error: 'Réponse Welipro invalide' }
      }
    }

    const groups = payload && payload.groups ? payload.groups : []
    let item = null
    let fallback = null
    for (let g = 0; g < groups.length; g++) {
      const items = groups[g].items || []
      for (let i = 0; i < items.length; i++) {
        const candidate = items[i]
        if (!fallback && candidate && candidate.url) fallback = candidate
        const digits = String(candidate.meta || '').replace(/\D/g, '')
        if (digits.indexOf(ice) !== -1) {
          item = candidate
          break
        }
      }
      if (item) break
    }
    if (!item) item = fallback

    if (!item || !item.url) {
      return { found: false, source: source }
    }

    const page = httpGet(String(item.url), {
      'User-Agent': 'Mozilla/5.0 (compatible; BeatrizVerifier/1.0)',
      Accept: 'text/html',
    })
    if (page.statusCode < 200 || page.statusCode >= 400) {
      return {
        found: true,
        source: source,
        company: {
          nom: String(item.title || ''),
          status: '',
          province: '',
          tribunal: '',
          activite: '',
          forme_juridique: formeFromWeliproMeta(item.meta),
        },
        error: 'Fiche Welipro inaccessible (' + page.statusCode + ')',
      }
    }

    const html = page.body
    const nom =
      firstMatch(html, [/<h1 class="headline[^"]*">([\s\S]*?)(?:<span|$)/i]) || String(item.title || '')
    const status =
      firstMatch(html, [
        /<dt class="text-ink-3">Statut au registre<\/dt>\s*<dd[^>]*>\s*([\s\S]*?)\s*<\/dd>/i,
      ]) ||
      firstMatch(html, [/bg-status-active[\s\S]*?<\/span>\s*([\s\S]*?)\s*<\/span>/i]) ||
      firstMatch(html, [/statut est\s*[«"]\s*([^»"]+)\s*[»"]/i])
    const tribunal =
      firstMatch(html, [/<dt class="text-ink-3">Tribunal<\/dt>\s*<dd[^>]*>[\s\S]*?>([^<]+)<\/a>/i]) ||
      firstMatch(html, [
        /<dt class="text-ink-3">Registre de commerce<\/dt>\s*<dd[^>]*>[\s\S]*?Tribunal de\s*([^<]+)<\/a>/i,
      ]) ||
      firstMatch(html, [/Tribunal de\s+([A-Za-zÀ-ÿ' -]+)/i])
    const activite =
      firstMatch(html, [/<section[^>]*id="activite"[\s\S]*?<p class="max-w-\[70ch\][^"]*">([\s\S]*?)<\/p>/i]) ||
      firstMatch(html, [/Activité déclarée\s*:\s*([^.<]+)/i]) ||
      firstMatch(html, [/<span class="mt-1 block[^"]*">([\s\S]*?)<\/span>/i])
    const formeJuridique = normalizeFormeJuridique(
      firstMatch(html, [
        /<dt class="text-ink-3">Forme juridique<\/dt>\s*<dd[^>]*>[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>/i,
      ]) ||
        firstMatch(html, [/<dt class="text-ink-3">Forme<\/dt>\s*<dd[^>]*>[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>/i]) ||
        firstMatch(html, [/<dt class="text-ink-3">Forme juridique<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/i]) ||
        firstMatch(html, [/<dt class="text-ink-3">Forme<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/i]) ||
        formeFromWeliproMeta(item.meta),
    )

    let province = tribunal
    const address = firstMatch(html, [/<address[^>]*>([\s\S]*?)<\/address>/i])
    if (address) {
      const city = address.split(',').pop()
      if (city) province = city.trim() || province
    }

    return {
      found: true,
      source: source,
      company: {
        nom: nom,
        status: status,
        province: province,
        tribunal: tribunal,
        activite: activite,
        forme_juridique: formeJuridique,
      },
    }
  } catch (err) {
    return { found: false, source: source, error: String(err) }
  }
}

function preferFilled(primary, fallback) {
  return primary && String(primary).trim() ? primary : fallback || ''
}

function mergeCompany(preferred, fallback) {
  const a = preferred || emptyCompany()
  const b = fallback || emptyCompany()
  return {
    nom: preferFilled(a.nom, b.nom),
    status: preferFilled(a.status, b.status),
    province: preferFilled(a.province, b.province),
    tribunal: preferFilled(a.tribunal, b.tribunal),
    activite: preferFilled(a.activite, b.activite),
    forme_juridique: preferFilled(a.forme_juridique, b.forme_juridique),
  }
}

function lookupIceAcrossSources(ice) {
  const attempts = []
  const sources = [lookupWelipro, lookupIceMaroc, lookupManagePro]

  let best = null
  for (let i = 0; i < sources.length; i++) {
    const result = sources[i](ice)
    attempts.push({
      source: result.source,
      found: !!result.found,
      error: result.error || '',
    })
    if (!result.found) continue
    if (!best) {
      best = result
      continue
    }
    best = {
      found: true,
      source: best.source,
      company: mergeCompany(best.company, result.company),
      error: best.error || result.error || '',
    }
  }

  if (!best) {
    return {
      ice: ice,
      found: false,
      source: '',
      company: emptyCompany(),
      attempts: attempts,
    }
  }

  return {
    ice: ice,
    found: true,
    source: best.source,
    company: best.company || emptyCompany(),
    attempts: attempts,
    error: best.error || '',
  }
}

function errorStatus(err) {
  if (err && typeof err.status === 'number') return err.status
  if (err && String(err).indexOf('Forbidden') !== -1) return 403
  return 400
}

function errorMessage(err) {
  return err && err.message ? err.message : String(err)
}

module.exports = {
  requireAdminAuth: requireAdminAuth,
  readJsonBody: readJsonBody,
  asList: asList,
  normalizeIce: normalizeIce,
  emptyCompany: emptyCompany,
  lookupIceAcrossSources: lookupIceAcrossSources,
  errorStatus: errorStatus,
  errorMessage: errorMessage,
}
