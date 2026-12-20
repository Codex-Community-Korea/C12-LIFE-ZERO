// Keep the name as entered. Only Hangul syllables have a known final consonant here.
function hasFinal(name:string){
  const text=name.normalize('NFC')
  const syllable=text.charCodeAt(text.length-1)-0xac00
  return syllable>=0&&syllable<11172&&syllable%28!==0
}
export const subject=(name:string)=>name+(hasFinal(name)?'이':'가')
export const withName=(name:string)=>name+(hasFinal(name)?'과':'와')
