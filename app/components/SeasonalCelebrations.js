export default function SeasonalCelebrations(){
 const cards=[
  {title:'Birthday Countdowns',status:'Available year-round',description:'Make their big day last a little longer.',photo:'/seasonal/birthday.jpg',tone:'#f7e4f1'},
  {title:'Valentine Countdowns',status:'Returning favorite · Available now on Etsy',description:'Fourteen little surprises, chosen with love.',photo:'/seasonal/valentine.jpg',tone:'#ffe9e6'},
  {title:'Easter Basket Surprises',status:'Returning this spring',description:'Springtime smiles and sweet little discoveries.',photo:'/seasonal/easter.jpg',tone:'#e8f2e9'},
  {title:'Cozy Fall Boxes',status:'Brand new this fall',description:'A little autumn magic to look forward to.',tone:'#fff0dc'},
  {title:'Christmas Countdowns',status:'Returning for the holiday season',description:'Little bits of magic, one day at a time.',photo:'/seasonal/christmas.jpg',tone:'#e7f0f0'}
 ];
 return <section id="seasonal-celebrations" aria-labelledby="seasonal-heading" className="px-4 py-12 sm:px-6 md:py-16 bg-gradient-to-b from-[#fffaf8] to-[#f9f3fb]">
 <div className="max-w-6xl mx-auto">
 <div className="text-center mb-8"><p className="text-[11px] font-bold uppercase tracking-[0.24em] text-brand-coral mb-2">From birthdays to holidays</p>
 <h2 id="seasonal-heading" className="font-display text-4xl md:text-5xl text-brand-plum leading-tight">A Year of Little Celebrations</h2>
 <p className="mt-3 text-brand-taupe text-base md:text-lg">The best gifts come in little bits, all year long.</p>
 <p className="mt-3 inline-block rounded-full border border-brand-lavender bg-white px-4 py-2 text-sm text-brand-plum font-semibold">Preview our seasonal collections · Direct website ordering coming later</p></div>
 <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-5">
 {cards.map((card,index)=><article key={card.title} className="flex flex-col rounded-2xl border border-brand-lavender bg-white overflow-hidden shadow-sm min-w-0" >
 <div className="aspect-[4/3] grid place-items-center overflow-hidden" style={{background:card.tone}}>
 {card.photo?<img src={card.photo} alt={card.title+' from Little Bits Boutique'} className="w-full h-full object-contain"/>:<svg aria-hidden="true" width="118" height="118" viewBox="0 0 118 118"><path d="M54 98C54 66 64 37 84 20" fill="none" stroke="#987c50" strokeWidth="3" strokeLinecap="round"/><path d="M80 21c-23-9-40 8-30 30 22 4 37-10 30-30Z" fill="#e5a16b"/><path d="M67 53c7-17 28-18 37-6-6 18-23 23-37 6Z" fill="#d8988d"/><path d="M56 74c-20 8-38-2-38-22 22-5 37 4 38 22Z" fill="#c9b07c"/><circle cx="35" cy="29" r="6" fill="#e9c4a0"/><circle cx="89" cy="89" r="5" fill="#dec2c5"/></svg>}
 </div><div className="p-3 md:p-4 text-center flex-1 flex flex-col items-center"><span className="inline-block text-xs font-bold leading-snug rounded-full px-2 py-1 text-brand-plum mb-3" style={{background:card.tone}}>{card.status}</span>
 <h3 className="font-display text-xl md:text-2xl leading-tight text-brand-plum">{card.title}</h3><p className="mt-2 text-xs md:text-sm leading-relaxed text-brand-taupe">{card.description}</p>{index<2&&<a href={index===0?"/shop/birthday-countdown":"/shop/valentine-countdown"} className="mt-3 text-sm font-bold text-brand-plum underline underline-offset-4">Preview options</a>}{index===1&&<a href="https://boutiquelittlebits.etsy.com/listing/4427449027" target="_blank" rel="noopener noreferrer" className="mt-3 text-sm font-bold text-brand-coral underline underline-offset-4">View on Etsy</a>}</div></article>)}
 </div></div></section>
}

