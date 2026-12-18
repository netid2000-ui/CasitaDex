// One constrained axis keeps the original aspect ratio.
export function photoPlan({width,height}:{width:number;height:number},limit:number){
 if(![width,height,limit].every(n=>Number.isSafeInteger(n)&&n>0))throw Error('Invalid image dimensions');
 const longest=Math.max(width,height), edge=Math.min(limit,longest);
 return {resize:longest>limit,dimension:width>=height?{width:edge}:{height:edge}};
}
export const photoLimits={thumbnail:384,event:2560} as const;
