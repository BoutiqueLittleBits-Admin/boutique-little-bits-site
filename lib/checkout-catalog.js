import { client } from './sanity';
export const getCheckoutProduct=slug=>client.withConfig({useCdn:false,perspective:'published'}).fetch(
  '*[_type == "product" && slug.current == $slug && active == true][0]{title,sku,active,basePrice,quantity,hasVariations,variations,hasPersonalization,personalization,personalizationFields,shippingProfile,freeShipping,countdownKind,fixedShipDate,orderCutoff,"image":coalesce(images[0].asset->url,externalImageUrl)}',{slug});
