'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { cityData } from '@/config/cityData';

// Mapping table from state name or code to the default city slug for that state.
const stateToCitySlug: Record<string, string> = {
  'karnataka': 'bengaluru',
  'ka': 'bengaluru',
  'tamil nadu': 'chennai',
  'tn': 'chennai',
  'telangana': 'hyderabad',
  'tg': 'hyderabad',
  'ts': 'hyderabad',
  'west bengal': 'kolkata',
  'wb': 'kolkata',
  'delhi': 'delhi',
  'dl': 'delhi',
  'jharkhand': 'bokaro-steel-city',
  'jh': 'bokaro-steel-city',
  'maharashtra': 'mumbai',
  'mh': 'mumbai',
  'haryana': 'gurugram',
  'hr': 'gurugram',
  'uttar pradesh': 'noida',
  'up': 'noida',
};

export default function AutoLocationRedirect() {
  const router = useRouter();

  useEffect(() => {
    // Prevent redirect loops if the user explicitly clicks back to home
    let hasRedirected = false;
    try {
      hasRedirected = !!sessionStorage.getItem('hasAutoRedirected');
    } catch (e) {
      // If sessionStorage is blocked/unavailable, we just skip it
    }

    if (hasRedirected) {
      return;
    }

    const checkLocation = async () => {
      let ipData: any = null;

      // 1. Try ipapi.co (Primary HTTPS API)
      try {
        const res = await fetch('https://ipapi.co/json/');
        if (res.ok) {
          const data = await res.json();
          if (data && (data.city || data.region)) {
            ipData = {
              city: data.city,
              region: data.region,
              region_code: data.region_code,
            };
          }
        }
      } catch (err) {
        console.warn('Primary ipapi.co lookup failed, trying fallback...', err);
      }

      // 2. Try ipinfo.io (Secondary HTTPS Fallback API)
      if (!ipData) {
        try {
          const res = await fetch('https://ipinfo.io/json');
          if (res.ok) {
            const data = await res.json();
            if (data && (data.city || data.region)) {
              ipData = {
                city: data.city,
                region: data.region,
                region_code: null, // ipinfo doesn't supply a direct region_code in standard free JSON
              };
            }
          }
        } catch (err) {
          console.warn('Fallback ipinfo.io lookup failed...', err);
        }
      }

      // 3. Process matches
      if (ipData) {
        const userCity = ipData.city ? ipData.city.toLowerCase().trim() : '';
        const userRegion = ipData.region ? ipData.region.toLowerCase().trim() : '';
        const userRegionCode = ipData.region_code ? ipData.region_code.toLowerCase().trim() : '';

        let matchedSlug = '';

        // Step A: Attempt exact city name match from our operational cities
        if (userCity) {
          const cityMatch = cityData.find(c => 
            c.name.toLowerCase() === userCity || 
            c.slug.toLowerCase() === userCity.replace(/ /g, '-')
          );
          if (cityMatch) {
            matchedSlug = cityMatch.slug;
          }
        }

        // Step B: Attempt state/region fallback match if no direct city matched
        if (!matchedSlug) {
          // Check by region name (state)
          if (userRegion && stateToCitySlug[userRegion]) {
            matchedSlug = stateToCitySlug[userRegion];
          } 
          // Check by region code
          else if (userRegionCode && stateToCitySlug[userRegionCode]) {
            matchedSlug = stateToCitySlug[userRegionCode];
          }

          // Special sub-region adjustments for multi-city states:
          if (matchedSlug) {
            if (matchedSlug === 'mumbai' && userCity === 'pune') {
              matchedSlug = 'pune';
            } else if (matchedSlug === 'gurugram' && userCity === 'faridabad') {
              matchedSlug = 'faridabad';
            } else if (matchedSlug === 'noida' && userCity === 'ghaziabad') {
              matchedSlug = 'ghaziabad';
            }
          }
        }

        // Step C: Route the user to their local page if matched
        if (matchedSlug) {
          try {
            sessionStorage.setItem('hasAutoRedirected', 'true');
          } catch (e) {}
          router.replace(`/${matchedSlug}`);
        } else {
          // Mark as checked to prevent infinite API calls on session pages
          try {
            sessionStorage.setItem('hasAutoRedirected', 'true');
          } catch (e) {}
        }
      }
    };

    checkLocation();
  }, [router]);

  // Returns null since this is an invisible logical component
  return null;
}
