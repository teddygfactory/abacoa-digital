/* IndexedDB keeps the actual review graph (shared quote references included).
 * Lists and search use the smaller card records, never the audio or review blobs. */
(() => {
  'use strict';
  const stores = ['cards','reviews','audio'];
  let connection;
  function open() {
    if (connection) return Promise.resolve(connection);
    return new Promise((resolve,reject) => {
      const req = indexedDB.open('polish-meetings',1);
      req.onupgradeneeded = () => stores.forEach(name=>req.result.createObjectStore(name));
      req.onerror = () => reject(req.error);
      req.onblocked = () => reject(Error('Close other Polish windows, then try again.'));
      req.onsuccess = () => {
        connection = req.result;
        connection.onversionchange = connection.onclose = () => {connection?.close(); connection=null;};
        resolve(connection);
      };
    });
  }
  async function query(names,mode,operation) {
    const db = await open();
    return new Promise((resolve,reject) => {
      const tx=db.transaction(names,mode);
      const table=name=>tx.objectStore(name);
      let result, failure;
      tx.oncomplete=()=>resolve(result);
      tx.onabort=()=>reject(failure || tx.error || Error('This browser could not save the change.'));
      const guard = fn => () => {
        try { result=fn(); }
        catch (e) { failure=e; tx.abort(); }
      };
      guard(()=>operation(table,guard))();
    });
  }
  const list = () => query(['cards'],'readonly',(table,guard)=>{
    const r=table('cards').getAll();
    r.onsuccess=guard(()=>r.result);
  });
  async function read(id) {
    return query(stores,'readonly',(table,guard)=>{
      const card=table('cards').get(id), review=table('reviews').get(id), audio=table('audio').get(id);
      audio.onsuccess=guard(()=>{
        if (!card.result || !review.result) throw Error('Meeting no longer available. Refresh the library.');
        return {card:card.result,review:review.result,audio:audio.result || null};
      });
    });
  }
  // Compare versions inside the write transaction to avoid losing another tab's edits.
  const conflict = 'This meeting changed in another tab. Reopen it or save your review as a new meeting.';
  const rev = () => crypto.randomUUID();
  function update(change) {
    return query(stores,'readwrite',(table,guard)=>{
      const request=table('cards').getAll();
      request.onsuccess=guard(()=>{
        const cards=request.result;
        const check = (id,version)=>{
          const card=cards.find(x=>x.id===id);
          if (!card || card.version!==version) throw Error(conflict);
          return card;
        };
        const put = card=>{
          card.version=rev(); card.updated=Date.now();
          table('cards').put(card,card.id);
        };
        return change({cards,check,put,table});
      });
    });
  }
  // One meeting may mention the same task as another. Only reviewer-managed
  // tracking fields are shared. Each original note and its evidence stay intact.
  function copyPlan(target,source) {
    target.group=source.group;
    target.due=source.due;
    target.completed=source.completed;
    target.owner=source.owner;
    target.override=source.override;
  }
  function saveCard(entry,{cards,check,put}) {
    const card=structuredClone(entry);
    if (card.version) check(card.id,card.version);
    else if (cards.some(c=>c.id===card.id)) throw Error(conflict);
    const tracked=new Map(card.tasks.map(t=>[t.group,t]));
    for (const other of cards) {
      if (other.id===card.id) continue;
      let changed=false;
      for (const t of other.tasks) if (tracked.has(t.group)) {
        const source=tracked.get(t.group);
        if (source.owner!==t.owner || source.due!==t.due || source.completed!==t.completed || t.override!==source.override) {
          copyPlan(t,source); changed=true;
        }
      }
      if (changed) put(other);
    }
    put(card);
    return card;
  }
  const save = (entry,review,media) => update(ctx=>{
    const {table}=ctx,card=saveCard(entry,ctx);
    table('reviews').put(review,card.id);
    if (media) table('audio').put(media,card.id);
    else table('audio').delete(card.id);
    return card;
  });
  const remove = card => update(({check,table})=>{
    check(card.id,card.version);
    for (const key of stores) table(key).delete(card.id);
  });
  function editCards(members,plan,{check,put}) {
    const records = new Map();
    for (const {card,task} of members) {
      const stored=check(card.id,card.version);
      if (records.has(stored.id)) throw Error('Choose a task from a different meeting.');
      const ref=stored.tasks.find(t=>t.id===task.id);
      if (!ref || ref.group!==task.group) throw Error(conflict);
      copyPlan(ref,plan);
      records.set(stored.id,stored);
    }
    records.forEach(put);
    return [...records.values()];
  }
  const edit = (members,plan) => update(ctx=>editCards(members,plan,ctx));
  window.PolishArchive={list,read,save,remove,edit,rev,saveCard,editCards};
})();
