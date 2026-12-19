/** Spreadsheet-oriented CSV. JSON remains the fidelity-preserving backup. */
export function tableExport(rows: readonly (readonly string[])[]): string {
  const quote=(cell:string) => {
    const active=/^[\s\u0000-\u001f\u007f\u200b\ufeff]*[=+\-@＝＋－＠]/u.test(cell) || /^[\t\r\n]/.test(cell)
    return '"'+(active?"'":"")+cell.replace(/"/g,'""')+'"'
  }
  return '\ufeff'+rows.map(row=>{
    if(row.length!==rows[0].length) throw Error("Mismatched column count.")
    return row.map(quote).join(',')
  }).join('\r\n')+'\r\n'
}
