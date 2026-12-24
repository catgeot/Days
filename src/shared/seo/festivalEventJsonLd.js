const SITE_ORIGIN = 'https://www.gateo.kr';

function plain(value) {
  return String(value ?? '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function pick(...values) {
  for (const value of values) {
    const text = String(value ?? '').trim();
    if (text) return text;
  }
  return '';
}

export function isFestivalSeoContentId(value) {
  return /^\d{1,32}$/.test(String(value ?? '').trim());
}

export function festivalSeoYmd(value) {
  const digits = String(value ?? '').replace(/\D/g, '');
  if (digits.length < 8) return '';
  const day = digits.slice(0, 8);
  const month = Number(day.slice(4, 6));
  const date = Number(day.slice(6, 8));
  if (month < 1 || month > 12 || date < 1 || date > 31) return '';
  return day;
}

export function festivalSeoIsoDate(value) {
  const day = festivalSeoYmd(value);
  if (!day) return '';
  return `${day.slice(0, 4)}-${day.slice(4, 6)}-${day.slice(6, 8)}`;
}

export function festivalSeoPageUrl(contentId, locale = 'ko') {
  const id = String(contentId ?? '').trim();
  const params = new URLSearchParams();
  params.set('festival', id);
  if (locale === 'en') params.set('lang', 'en');
  return `${SITE_ORIGIN}/korea?${params.toString()}`;
}

export function festivalSeoHreflang(contentId) {
  const koUrl = festivalSeoPageUrl(contentId, 'ko');
  const enUrl = festivalSeoPageUrl(contentId, 'en');
  return [
    { hreflang: 'ko', href: koUrl },
    { hreflang: 'en', href: enUrl },
    { hreflang: 'x-default', href: koUrl },
  ];
}

export function festivalSeoHttpsImage(raw) {
  let url = String(raw ?? '').trim();
  if (!url || /^(javascript|data):/i.test(url)) return '';
  if (url.startsWith('//')) url = `https:${url}`;
  else if (/^http:\/\//i.test(url)) url = `https://${url.slice('http://'.length)}`;
  if (!/^https:\/\//i.test(url)) return '';
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') return '';
    return parsed.href;
  } catch {
    return '';
  }
}

function koreanDate(day, withYear) {
  if (!day) return '';
  const year = Number(day.slice(0, 4));
  const month = Number(day.slice(4, 6));
  const date = Number(day.slice(6, 8));
  if (withYear) return `${year}년 ${month}월 ${date}일`;
  return `${month}월 ${date}일`;
}

export function formatFestivalSeoDates(startRaw, endRaw) {
  const start = festivalSeoYmd(startRaw);
  const end = festivalSeoYmd(endRaw);
  const startText = koreanDate(start, true);
  const endText = koreanDate(end, true);
  if (!startText && !endText) return '';
  if (!endText || start === end) return startText || endText;
  if (!startText) return endText;
  if (start.slice(0, 4) === end.slice(0, 4)) return `${startText}–${koreanDate(end, false)}`;
  return `${startText}–${endText}`;
}

export function festivalSeoLocationText(placeName, address) {
  const venue = plain(placeName);
  const addr = plain(address);
  if (venue && addr && venue !== addr) return `${venue}, ${addr}`;
  return venue || addr;
}

export function buildFestivalSearchDescription({ name, dates, location } = {}) {
  const title = plain(name);
  const when = plain(dates);
  const where = plain(location);
  const whenWhere = when && where ? `${when}, ${where}` : when || where;
  if (title && whenWhere) return `${title}. ${whenWhere}`;
  return title || whenWhere;
}

function finiteCoord(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/**
 * @param {{
 *   contentId?: string,
 *   name?: string,
 *   startDate?: string,
 *   endDate?: string,
 *   placeName?: string,
 *   address?: string,
 *   image?: string,
 *   description?: string,
 *   url?: string,
 *   locale?: string,
 *   lat?: number | string,
 *   lng?: number | string,
 * }} input
 */
export function buildFestivalEventJsonLd(input = {}) {
  const contentId = String(input.contentId ?? '').trim();
  const name = plain(input.name);
  const startDate = festivalSeoIsoDate(input.startDate);
  const endDate = festivalSeoIsoDate(input.endDate) || startDate;
  const placeName = plain(input.placeName);
  const address = plain(input.address);
  const locationName = placeName || address;
  const locationAddress = address || placeName;
  if (!isFestivalSeoContentId(contentId) || !name || !startDate || !locationName) return null;

  const locale = input.locale === 'en' ? 'en' : 'ko';
  const url = String(input.url || '').trim() || festivalSeoPageUrl(contentId, locale);
  const image = festivalSeoHttpsImage(input.image);
  const description =
    plain(input.description) ||
    buildFestivalSearchDescription({
      name,
      dates: formatFestivalSeoDates(input.startDate, input.endDate),
      location: festivalSeoLocationText(placeName, address),
    });

  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name,
    startDate,
    endDate,
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    location: {
      '@type': 'Place',
      name: locationName,
      address: locationAddress,
    },
    description,
    url,
  };
  if (image) schema.image = image;

  const lat = finiteCoord(input.lat);
  const lng = finiteCoord(input.lng);
  if (lat != null && lng != null) {
    schema.location.geo = {
      '@type': 'GeoCoordinates',
      latitude: lat,
      longitude: lng,
    };
  }
  return schema;
}

export function festivalSeoFieldsFromDetail(detail, contentId) {
  const id = String(contentId ?? '').trim();
  if (!isFestivalSeoContentId(id) || !detail || detail.ok === false) return null;
  const intro = detail.intro && typeof detail.intro === 'object' ? detail.intro : null;
  const common = detail.common && typeof detail.common === 'object' ? detail.common : null;
  if (!intro && !common) return null;

  const name = plain(pick(common?.title, intro?.title, detail.title));
  const startDate = festivalSeoYmd(
    pick(intro?.eventStartDate, intro?.eventstartdate, common?.eventStartDate, common?.eventstartdate),
  );
  const endDate = festivalSeoYmd(
    pick(intro?.eventEndDate, intro?.eventenddate, common?.eventEndDate, common?.eventenddate),
  );
  const address = plain(pick(common?.addr1, intro?.addr1));
  const placeName = plain(pick(intro?.eventplace, intro?.eventPlace, common?.eventplace, address));
  const image = festivalSeoHttpsImage(
    pick(
      common?.firstimage,
      common?.firstImage,
      common?.imageUrl,
      intro?.firstimage,
      intro?.firstImage,
      common?.firstimage2,
      intro?.firstimage2,
    ),
  );
  const lat = pick(common?.mapy, intro?.mapy);
  const lng = pick(common?.mapx, intro?.mapx);
  if (!name) return null;
  return { contentId: id, name, startDate, endDate, placeName, address, image, lat, lng };
}

export function festivalSeoFieldsFromItem(item, detail = null) {
  const fromDetail = detail ? festivalSeoFieldsFromDetail(detail, item?.contentId || detail.contentId) : null;
  const contentId = String(item?.contentId || fromDetail?.contentId || '').trim();
  if (!isFestivalSeoContentId(contentId)) return null;
  const name = plain(pick(item?.title, item?.titleEn, fromDetail?.name));
  if (!name) return null;
  return {
    contentId,
    name,
    startDate: festivalSeoYmd(pick(item?.eventStartDate, item?.eventstartdate, fromDetail?.startDate)),
    endDate: festivalSeoYmd(pick(item?.eventEndDate, item?.eventenddate, fromDetail?.endDate)),
    placeName: plain(pick(item?.eventplace, item?.eventPlace, fromDetail?.placeName, item?.addr1)),
    address: plain(pick(item?.addr1, fromDetail?.address)),
    image: festivalSeoHttpsImage(
      pick(item?.firstimage, item?.firstImage, item?.imageUrl, fromDetail?.image),
    ),
    lat: pick(item?.mapy, fromDetail?.lat),
    lng: pick(item?.mapx, fromDetail?.lng),
  };
}

export function buildFestivalClientSeo(item, { locale = 'ko', detail = null } = {}) {
  const fields = festivalSeoFieldsFromItem(item, detail);
  if (!fields) return null;
  const loc = locale === 'en' ? 'en' : 'ko';
  const dates = formatFestivalSeoDates(fields.startDate, fields.endDate);
  const location = festivalSeoLocationText(fields.placeName, fields.address);
  const description = buildFestivalSearchDescription({
    name: fields.name,
    dates,
    location,
  });
  const canonicalUrl = festivalSeoPageUrl(fields.contentId, loc);
  return {
    title: fields.name,
    description: description || fields.name,
    keywords: `${fields.name}, 축제, GATEO`,
    canonicalUrl,
    hreflangAlternates: festivalSeoHreflang(fields.contentId),
    image: fields.image,
    jsonLd: buildFestivalEventJsonLd({
      ...fields,
      description,
      url: canonicalUrl,
      locale: loc,
    }),
  };
}
