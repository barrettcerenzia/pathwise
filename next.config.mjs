export default {
 poweredByHeader: false,
 async headers(){
 const origin=process.env.NEXT_PUBLIC_SUPABASE_URL?new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin:'';
 const production=process.env.NODE_ENV==='production';
 const restrictions=production?`; connect-src 'self' ${origin}; img-src 'self' data:; font-src 'self'; frame-src 'none'; script-src-attr 'none'`:'';
 return [{source:'/:path*',headers:[
 {key:'X-Content-Type-Options',value:'nosniff'},
 {key:'X-Frame-Options',value:'DENY'},
 {key:'Referrer-Policy',value:'strict-origin-when-cross-origin'},
 {key:'Permissions-Policy',value:'camera=(), microphone=(), geolocation=()'},
 {key:'Content-Security-Policy',value:"frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'"+restrictions}
 ]}];}
};
