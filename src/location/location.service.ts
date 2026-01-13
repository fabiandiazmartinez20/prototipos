// src/location/location.service.ts
import { Injectable, NotFoundException } from '@nestjs/common';

@Injectable()
export class LocationService {
  private cache = new Map<string, any>();

  async getLocationByCp(cp: string): Promise<any> {
    if (this.cache.has(cp)) {
      console.log('CACHE HIT →', cp);
      return this.cache.get(cp);
    }

    // 1. México API → siempre confiable para colonias, estado y municipio
    const mexicoRes = await fetch(
      `https://mexico-api.devaleff.com/api/codigo-postal/${cp}`,
    );
    const mexicoJson = await mexicoRes.json();

    if (!mexicoJson?.data?.length) {
      throw new NotFoundException('Código postal no encontrado');
    }

    const info = mexicoJson.data[0];
    const municipio = info.D_mnpio || info.d_mnpio;
    const estado = info.d_estado;

    // 2. Intentamos Nominatim (rápido si responde)
    let lat = 23.6345;
    let lng = -102.5528;

    try {
      const query = `${info.d_asenta}, ${municipio}, ${estado}, México`;
      const nominatimRes = await Promise.race([
        fetch(
          `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=mx&q=${encodeURIComponent(query)}`,
          {
            headers: { 'User-Agent': 'RaicezMexico/1.0 (+https://raicez.mx)' },
          },
        ),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('timeout')), 3500),
        ),
      ]);

      const data = await (nominatimRes as Response).json();
      if (data[0]?.lat && data[0]?.lon) {
        lat = parseFloat(data[0].lat);
        lng = parseFloat(data[0].lon);
        console.log('Nominatim dio coordenadas →', lat, lng);
      } else {
        throw new Error('Sin coordenadas');
      }
    } catch (error) {
      console.log(
        'Nominatim falló o fue lento → usando coordenadas reales del municipio',
      );
      const coords = this.getMunicipioCoords(municipio, estado);
      lat = coords.lat;
      lng = coords.lng;
    }

    const result = {
      estado,
      municipio,
      colonias: mexicoJson.data.map((d: any) => d.d_asenta),
      lat,
      lng,
    };

    // Cache
    this.cache.set(cp, result);
    return result;
  }
  async buscarCpPorTexto(texto: string): Promise<any[]> {
    const query = texto.toLowerCase().trim();

    // Si ya es un CP de 5 dígitos
    if (/^\d{5}$/.test(query)) {
      try {
        const loc = await this.getLocationByCp(query);
        return [
          {
            cp: query,
            colonia: loc.colonias[0] || '',
            municipio: loc.municipio,
            estado: loc.estado,
          },
        ];
      } catch {
        return [];
      }
    }

    try {
      const res = await fetch(
        `https://mexico-api.devaleff.com/api/codigo-postal/buscar?query=${encodeURIComponent(query)}&limit=10`,
      );
      const data = await res.json();

      if (!data?.data?.length) return [];

      return data.data.map((item: any) => ({
        cp: item.d_codigo,
        colonia: item.d_asenta || '',
        municipio: item.D_mnpio || item.d_mnpio,
        estado: item.d_estado,
      }));
    } catch (error) {
      console.log('Error buscando CP por texto:', error);
      return [];
    }
  }
  async getLocationByCpSafe(cp: string): Promise<any> {
    const cleanCp = cp.trim();

    // Si es formato inválido → fallback nacional
    if (!/^\d{5}$/.test(cleanCp)) {
      return {
        estado: 'México',
        municipio: 'Centro',
        colonias: ['Zona aproximada'],
        lat: 23.6345,
        lng: -102.5528,
        cp_valido: false,
      };
    }

    try {
      const result = await this.getLocationByCp(cleanCp);
      result.cp_valido = true;
      return result;
    } catch (error) {
      // SI FALLÓ → fallback inteligente por prefijo
      console.log(`CP ${cleanCp} no existe → fallback seguro`);
      const fallback = this.getFallbackByPrefix(cleanCp);
      return {
        estado: fallback.estado,
        municipio: fallback.municipio,
        colonias: [`Cerca de ${fallback.municipio}`],
        lat: fallback.lat,
        lng: fallback.lng,
        cp_valido: false,
      };
    }
  }

  private getFallbackByPrefix(cp: string): any {
    const prefix = cp.substring(0, 2);
    const fallbacks: Record<string, any> = {
      '82': {
        estado: 'Sinaloa',
        municipio: 'Mazatlán',
        lat: 23.2325,
        lng: -106.4268,
      },
      '83': {
        estado: 'Sinaloa',
        municipio: 'Culiacán',
        lat: 24.8018,
        lng: -107.3968,
      },
      '68': {
        estado: 'Oaxaca',
        municipio: 'Oaxaca de Juárez',
        lat: 17.0594,
        lng: -96.7216,
      },
      '04': {
        estado: 'Ciudad de México',
        municipio: 'Coyoacán',
        lat: 19.3499,
        lng: -99.1617,
      },
      '72': {
        estado: 'Puebla',
        municipio: 'Puebla',
        lat: 19.0414,
        lng: -98.2063,
      },
      '44': {
        estado: 'Jalisco',
        municipio: 'Guadalajara',
        lat: 20.6752,
        lng: -103.3475,
      },
      '86': {
        estado: 'Tabasco',
        municipio: 'Villahermosa',
        lat: 17.9869,
        lng: -92.9183,
      },
      '90': {
        estado: 'Veracruz',
        municipio: 'Veracruz',
        lat: 19.1738,
        lng: -96.1342,
      },
      '97': {
        estado: 'Yucatán',
        municipio: 'Mérida',
        lat: 20.9674,
        lng: -89.5926,
      },
    };
    return (
      fallbacks[prefix] || {
        estado: 'México',
        municipio: 'Centro',
        lat: 23.6345,
        lng: -102.5528,
      }
    );
  }

  private getMunicipioCoords(municipioRaw: string, estadoRaw: string) {
    const normalize = (str: string) =>
      str
        .trim()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/ de /g, ' de ')
        .replace(/\s+/g, ' ')
        .toLowerCase();

    const mun = municipioRaw.trim();
    const est = estadoRaw.trim();

    const variants: Record<string, string> = {
      jalapa: 'Jalpa de Méndez',
      'jalpa de mendez': 'Jalpa de Méndez',
      'jalpa de mendez ': 'Jalpa de Méndez',

      villahermosa: 'Villahermosa',
      vha: 'Villahermosa',
      centro: 'Centro',
      'oaxaca de juarez': 'Oaxaca de Juárez',
      cdmx: 'Ciudad de México',
      coyoacan: 'Coyoacán',
    };

    const normalizedKey = variants[normalize(mun)] || mun;
    const key = `${normalizedKey},${est}`;

    const coords: Record<string, { lat: number; lng: number }> = {
      'Jalpa de Méndez,Tabasco': { lat: 18.1764, lng: -93.0629 },
      'Villahermosa,Tabasco': { lat: 17.9869, lng: -92.9183 },
      'Centro,Tabasco': { lat: 17.9869, lng: -92.9183 },
      'Paraíso,Tabasco': { lat: 18.1443, lng: -93.1817 },
      'Cárdenas,Tabasco': { lat: 18.0011, lng: -93.3727 },
      'Comalcalco,Tabasco': { lat: 18.295, lng: -93.2239 },

      'Mazatlán,Sinaloa': { lat: 23.2325, lng: -106.4268 },
      'Culiacán,Sinaloa': { lat: 24.8018, lng: -107.3968 },
      'Oaxaca de Juárez,Oaxaca': { lat: 17.0594, lng: -96.7216 },
      'Puebla,Puebla': { lat: 19.0414, lng: -98.2063 },
      'Guadalajara,Jalisco': { lat: 20.6752, lng: -103.3475 },
      'Mérida,Yucatán': { lat: 20.9674, lng: -89.5926 },
      'Tuxtla Gutiérrez,Chiapas': { lat: 16.7516, lng: -93.102 },
      'Ciudad de México,Ciudad de México': { lat: 19.4326, lng: -99.1332 },
    };

    const result = coords[key] || { lat: 23.6345, lng: -102.5528 };
    console.log(
      `Fallback usado: "${mun},${est}" → normalizado como "${key}" →`,
      result,
    );
    return result;
  }
}
