// Teacher planning suggestions only. Never use this index to set or approve SP.
(function(root){
  'use strict';
  // Each pair is one teaching week. Title, SP guard, PAK21 and differentiation.
  const sessions=[
    // Minggu 1
    ["Badan saya", "1.1.1", "Rakan menunjuk pada carta muka, pasangan memilih label. Tukar peranan.", "Mulakan dengan dua label. Cabar murid menerangkan fungsi setiap bahagian."],
    ["Lagu badan saya", "1.1.2, 1.1.3", "Murid mencipta corak tepukan untuk ditiru pasangan.", "Bimbing dengan satu tepukan. Cabar murid menggabungkan tepukan dan hentakan."],
    // Minggu 2
    ["Lima deria saya", "1.1.4, 1.1.5", "Pasangan saling meneka deria berdasarkan lukisan rakan.", "Beri pilihan mata atau telinga. Minta murid yang bersedia memberi dua contoh."],
    ["Kotak rahsia", "1.1.6", "Seorang memberi petunjuk tentang tekstur, seorang lagi meneka objek.", "Beri pilihan licin atau kasar. Cabar murid memberi dua petunjuk."],
    // Minggu 3
    ["Dulu dan sekarang", "1.1.7", "Pasangan menyemak urutan gambar dan menjelaskan pilihan pertama.", "Tunjuk gambar bayi sebagai panduan. Cabar murid meramal perubahan seterusnya."],
    ["Kita membesar", "1.1.8", "Pasangan bergilir menyebut satu perbezaan ukuran tanpa menilai rakan.", "Bantu dengan isyarat tangan. Minta murid menerangkan sebab ukuran berbeza."],
    // Minggu 4
    ["Pokok keluarga", "1.1.11", "Pasangan bergilir memperkenalkan watak dalam keluarga rekaan.", "Bantu murid memilih satu gambar. Cabar murid menerangkan dua hubungan."],
    ["Lagu keluarga saya", "1.1.9, 1.1.10", "Seorang menyanyi sebaris, pasangan menyahut dengan gerakan.", "Benarkan murid mengikut gerakan dahulu. Cabar murid mencipta gerakan sendiri."],
    // Minggu 5
    ["Siapa mewarisi apa", "1.1.12", "Pasangan bergilir memadankan kad dan memberi sebab.", "Fokus pada rambut dahulu. Cabar murid membandingkan dua ciri pada kad."],
    ["Cerita ciri keluarga", "1.1.13", "Pendengar menunjuk ciri yang disebut oleh pasangan. Tukar peranan.", "Beri rangka ayat “Rambutnya …”. Cabar murid menerangkan dua ciri watak."],
    // Minggu 6
    ["Tanda sayang", "1.1.14", "Pasangan bergilir melakonkan cara membantu keluarga untuk diteka.", "Tawarkan dua gambar. Cabar murid mencadangkan cara lain untuk membantu."],
    ["Kad penghargaan", "1.1.15", "Pasangan saling menunjukkan cara melipat kad dan menyemak lipatan.", "Sediakan kad siap lipat jika perlu. Cabar murid menambah ucapan sendiri."],
    // Minggu 7
    ["Siapkan karya", "1.1.15", "Pasangan berlatih mengucapkan terima kasih dan saling memberi pujian.", "Bimbing dengan frasa pendek. Galakkan murid menyatakan sebab berterima kasih."],
    ["Semak Tema 1", "Ulang 1.1.1 hingga 1.1.15", "Setiap ahli memadankan satu gambar dan rakan menyemak pilihan.", "Bacakan pilihan jika perlu. Minta murid menjelaskan satu padanan."],
    // Minggu 8
    ["Badan bersih, badan sihat", "2.1.1, 2.1.2", "Seorang menyebut amalan bersih, pasangan meramal kesan jika diabaikan.", "Gunakan gambar gigi sebagai petunjuk. Cabar murid memberi contoh lain."],
    ["Tunjuk cara saya", "2.1.3", "Seorang menunjukkan cara mencuci tangan, rakan menyemak urutan.", "Tunjukkan gambar langkah demi langkah. Cabar murid membimbing rakan."],
    // Minggu 9
    ["Lagu bersih", "2.1.4, 2.1.5", "Kumpulan bergilir memimpin gerakan mengikut lirik.", "Benarkan murid meniru satu gerakan. Cabar murid mencipta gerakan baharu."],
    ["Poster bersih", "2.1.6", "Rakan menyebut mesej yang difahami sebelum pelukis menerangkannya.", "Bantu dengan frasa “Mari kita …”. Cabar murid memberi sebab bagi ajakan."],
    // Minggu 10
    ["Tiga kali makan", "2.1.7, 2.1.8", "Pasangan bergilir memilih gambar dan menjelaskan waktu makan.", "Gunakan gambar waktu sebagai panduan. Cabar murid menyusun ketiga-tiga waktu."],
    ["Menu saya sehari", "2.1.9", "Pasangan membandingkan menu dan mencari satu persamaan.", "Bimbing murid melukis satu hidangan dahulu. Cabar murid mempelbagaikan menu."],
    // Minggu 11
    ["Bina makanan", "2.1.10", "Ahli kumpulan bergilir membentuk dan menamakan model makanan.", "Beri doh siap dibahagi. Cabar murid menggabungkan model menjadi hidangan."],
    ["Pinggan saya", "2.1.10", "Setiap ahli menerangkan satu pilihan makanan dan menjawab soalan rakan.", "Benarkan murid menunjuk model. Cabar murid menjelaskan pilihan makanan."],
    // Minggu 12
    ["Lagu makan", "2.1.11", "Kumpulan bergilir menyanyi dan menyahut nama makanan dalam lagu.", "Bimbing pada baris ulangan. Cabar murid menggantikan satu nama makanan."],
    ["Detik lagu", "2.1.12", "Kedua-dua kumpulan bertukar tugas selepas satu rangkap.", "Beri isyarat pada detik pertama. Cabar murid mengekalkan detik tanpa isyarat."],
    // Minggu 13
    ["Postur dan tidur", "2.1.13, 2.1.14", "Pasangan berbincang dan berkongsi satu nasihat untuk watak dalam cerita.", "Beri pilihan tidur awal atau lewat. Cabar murid menjelaskan kesan pilihan."],
    ["Semak Tema 2", "Ulang 2.1.1 hingga 2.1.14", "Rakan meneka waktu makan berdasarkan menu yang disusun pasangan.", "Terima jawapan bergambar. Cabar murid memberikan satu tip kesihatan."],
    // Minggu 14
    ["Selamat atau tidak", "3.1.1", "Pasangan menyemak satu kad pilihan dan memberi sebab pengelasannya.", "Mulakan dengan dua kad yang jelas. Cabar murid mencadangkan tindakan selamat."],
    ["Di mana bahaya", "3.1.2", "Setiap pasangan memilih satu tempat dan berkongsi cara mengelakkan bahaya.", "Bantu dengan gambar kelas. Cabar murid membandingkan dua tempat."],
    // Minggu 15
    ["Rahsia saya", "3.1.3", "Murid memilih jawapan untuk watak rekaan dan boleh menunjuk pilihan secara senyap.", "Bacakan dua pilihan. Murid yang bersedia boleh mencadangkan ayat lain."],
    ["Sentuhan saya", "3.1.4, 3.1.5", "Murid memilih kad emosi bagi watak rekaan. Perkongsian secara sukarela.", "Terima isyarat tanpa suara. Jika bersedia, murid boleh memilih orang dewasa yang boleh membantu watak."],
    // Minggu 16
    ["Berani kata TIDAK", "3.1.6", "Murid memilih tindakan untuk watak rekaan tanpa sentuhan atau lakonan berpasangan.", "Tunjuk satu langkah pada satu masa. Murid boleh menyusun tiga tindakan jika bersedia."],
    ["Apa saya buat", "3.1.7", "Kumpulan memilih tindakan untuk watak pada kad tanpa berkongsi kisah sendiri.", "Beri dua pilihan gambar. Jika bersedia, murid boleh menjelaskan pilihan watak."],
    // Minggu 17
    ["Lagu selamat", "3.1.8", "Kumpulan bertukar peranan sebagai penyanyi dan penggerak.", "Bimbing pada baris ulangan. Cabar murid menyelitkan satu pesanan selamat."],
    ["Poster awas", "3.1.9", "Pasangan meneka bahaya pada poster dan mencadangkan tindakan selamat.", "Beri frasa “Awas …”. Cabar murid menambah sebab amaran."],
    // Minggu 18
    ["Wira keselamatan", "3.1.10, 3.1.11", "Pasangan bergilir memilih warna dan menerangkan tugas wira.", "Beri cebisan siap koyak. Cabar murid menambah latar tempat bertugas."],
    ["Pameran selamat", "3.1.12", "Pelawat memilih satu karya dan menyebut pesanan keselamatannya.", "Benarkan penerangan kepada guru sahaja. Cabar murid menjawab soalan pelawat."],
    // Minggu 19
    ["Buru benda hidup", "4.1.1", "Pasangan memilih satu penemuan dan mempertahankan pengelasannya dengan bukti.", "Beri dua gambar berbeza. Cabar murid menerangkan mengapa awan bukan benda hidup."],
    ["Apa bezanya", "4.1.2", "Pasangan bergilir menyebut ciri dan menyemak tanda pada lembaran.", "Bantu dengan soalan “Adakah ia membesar?” Cabar murid memberi bukti lain."],
    // Minggu 20
    ["Apa yang mereka perlu", "4.1.3", "Setiap ahli memilih satu keperluan dan rakan memberi contoh.", "Mulakan dengan manusia. Cabar murid mencari keperluan yang sama bagi tumbuhan."],
    ["Kenapa perlu", "4.1.5", "Pasangan memadankan keperluan dan meramal kesan jika tiada.", "Bimbing satu padanan dahulu. Cabar murid membandingkan dua haiwan."],
    // Minggu 21
    ["Lagu alam", "4.1.4", "Kumpulan mendengar lirik rakan dan mengenal pasti satu keperluan bersama.", "Bimbing dengan baris ulangan. Cabar murid mencipta baris untuk haiwan lain."],
    ["Mesti bersih", "4.1.6", "Seorang menyebut sebab, rakan memilih gambar akibat dan menjelaskan padanan.", "Fokus pada satu gambar makanan. Cabar murid mencadangkan cara mencegah masalah."],
    // Minggu 22
    ["Kehendak saya", "4.1.7", "Pasangan bergilir menunjukkan lukisan dan menerangkan satu pilihan.", "Tawarkan gambar untuk dipilih. Cabar murid menyusun kehendak mengikut keutamaan."],
    ["Perlu atau mahu", "4.1.8", "Pasangan membandingkan satu barang yang ditinggalkan dan sebabnya.", "Beri dua pilihan barang. Cabar murid menilai semula pilihan ketika hujan."],
    // Minggu 23
    ["Dengar bunyi", "4.1.9, 4.1.10", "Ahli bergilir menghasilkan bunyi dan meneka cara bunyi dihasilkan.", "Tunjuk cara mengetuk dan menepuk. Cabar murid menghasilkan dua bunyi daripada satu bahan."],
    ["Suara ajaib", "4.1.11", "Kumpulan menyusun kad dan membahagikan peranan bunyi dalam cerita.", "Bimbing murid meniru satu bunyi. Cabar murid memberi isyarat giliran."],
    // Minggu 24
    ["Muzik kotak dan tin", "4.1.12", "Kumpulan pendengar meniru satu corak bunyi kumpulan yang membuat persembahan.", "Bimbing dengan detik tangan. Cabar murid menggabungkan dua corak."],
    ["Bunyi baik, bunyi bahaya", "4.1.13", "Pasangan memilih bunyi amaran dan berkongsi tindakan yang sesuai.", "Tunjukkan dua gambar. Cabar murid menjelaskan bila bunyi itu berguna."],
    // Minggu 25
    ["Nama perasaan", "4.1.14, 4.1.15", "Pasangan memilih emosi watak dan membandingkan jawapan dengan sopan.", "Beri tiga pilihan wajah. Cabar murid menjelaskan dua kemungkinan perasaan."],
    ["Urus perasaan", "4.1.16", "Seorang menunjukkan cara menenangkan diri, rakan meniru dan bertukar peranan.", "Bimbing pernafasan perlahan. Cabar murid mencadangkan cara kedua."],
    // Minggu 26
    ["Lakar dan lagu rasa", "4.1.17, 4.1.18", "Rakan meneka emosi watak dan menyebut petunjuk pada lakaran.", "Beri dua pilihan emosi. Cabar murid membandingkan dua ekspresi."],
    ["Semak Tema 4", "Ulang 4.1.1 hingga 4.1.18", "Setiap kumpulan masuk mengikut isyarat ketua untuk membentuk suasana hutan.", "Bimbing dengan satu bunyi berulang. Cabar murid memimpin perubahan bunyi."],
    // Minggu 27
    ["Dari mana cahaya", "5.1.1, 5.1.2", "Pasangan menyemak satu gambar dan menerangkan sama ada objek mengeluarkan cahaya.", "Mulakan dengan lampu. Cabar murid membezakan sumber cahaya dan pemantul."],
    ["Terang dan gelap", "5.1.3", "Pasangan membandingkan jawapan dan memberi sebab satu aktiviti lebih mudah dilakukan.", "Fokus pada satu aktiviti. Cabar murid meramal kesan perubahan cahaya."],
    // Minggu 28
    ["Mata dan skrin", "5.1.4", "Pasangan bergilir menunjukkan satu amalan menjaga mata untuk diteka.", "Bantu murid memilih satu janji dahulu. Cabar murid menerangkan bila janji itu diamalkan."],
    ["Lagu cahaya", "5.1.5, 5.1.6", "Seorang memimpin gerakan reben, pasangan meniru mengikut tempo.", "Tunjukkan satu gerakan mudah. Cabar murid mengubah gerakan apabila tempo berubah."],
    // Minggu 29
    ["Kraf cahaya dunia", "5.1.7", "Pasangan bergilir memilih kraf dan menyebut ciri yang membantu padanan.", "Mulakan dengan satu kraf. Cabar murid membandingkan dua reka bentuk."],
    ["Buat kraf cahaya", "5.1.8", "Seorang menggerakkan lampu, rakan memerhati kesan pada kraf. Tukar tugas.", "Tandakan kedudukan lampu. Cabar murid membandingkan kesan dua jarak."],
    // Minggu 30
    ["Mercu tanda kita", "5.2.1", "Rakan meneka mercu tanda berdasarkan satu ciri pada lukisan.", "Beri dua gambar rujukan. Cabar murid menambah ciri yang membezakan tempat itu."],
    ["Malaysia dan dunia", "5.2.2, 5.2.3", "Pasangan bergilir mengelaskan gambar dan menyemak lokasi.", "Mulakan dengan mercu tanda Malaysia. Cabar murid menamakan negara bagi gambar lain."],
    // Minggu 31
    ["Lagu Malaysia", "5.2.4", "Kumpulan bergilir mencipta gerakan mercu tanda untuk diteka rakan.", "Bimbing pada baris ulangan. Cabar murid mencipta gerakan mercu tanda tempatan."],
    ["Lukis dengan grid", "5.2.5", "Pasangan menunjukkan petak yang sepadan dan mencadangkan satu pembetulan.", "Tandakan petak mula. Cabar murid menyemak kedudukan tanpa bantuan."],
    // Minggu 32
    ["Bina mercu tanda", "5.2.6, 5.2.7", "Setiap ahli menerangkan satu langkah mengikut urutan binaan.", "Beri dua langkah untuk disusun dahulu. Cabar murid menjelaskan sebab urutan itu penting."],
    ["Pameran mercu tanda", "5.2.8, ulang Tema 5", "Pelawat mengemukakan satu soalan tentang model dan pembina menjawab.", "Benarkan murid menunjuk bahagian model. Cabar murid menerangkan cara membinanya."],
    // Minggu 33
    ["Cari masalah", "6.1.1", "Setiap ahli mencadangkan masalah dan kumpulan memilih satu dengan alasan.", "Beri gambar pilihan. Cabar murid menyatakan siapa yang terkesan."],
    ["Kumpul idea", "6.1.2", "Ahli berkongsi sebab undian dan menyemak jumlah pelekat bersama.", "Bandingkan dua gambar idea. Cabar murid menggabungkan dua cadangan."],
    // Minggu 34
    ["Rancang langkah", "6.1.3", "Ahli bergilir menyebut langkah dan bersetuju tentang pembahagian tugas.", "Beri kad langkah bergambar. Cabar murid menyediakan rancangan kedua."],
    ["Mula bina", "6.1.4", "Seorang menunjukkan hasil, rakan menyemak langkah sebelum menandakannya.", "Bimbing semakan satu tugas. Cabar murid menentukan langkah seterusnya."],
    // Minggu 35
    ["Siap dan uji", "6.1.4", "Seorang menguji produk, rakan melaporkan hasil dan mencadangkan pembaikan.", "Tanya “Adakah ia berfungsi?” Cabar murid menguji semula selepas pembaikan."],
    ["Pilih cara tunjuk", "6.2.1, 6.2.2", "Ahli mencuba dua cara dan mengundi cara yang paling jelas kepada penonton.", "Tunjukkan dua contoh. Cabar murid menggabungkan dua cara persembahan."],
    // Minggu 36
    ["Sedia untuk pentas", "6.2.3", "Penonton menyebut satu kekuatan dan satu cadangan selepas latihan.", "Beri kad gambar sebagai panduan. Cabar murid menjawab soalan penonton."],
    ["Hari adiwira", "6.2.4, ulang Tema 6", "Ahli bergilir memperkenalkan produk dan menghargai sumbangan rakan.", "Benarkan murid menunjukkan produk. Cabar murid menjelaskan satu penambahbaikan."],
  ];
  const norm=v=>String(v||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  function applies(subject,map){
    return Number(map?.year)===1 && (!map.academic_year||Number(map.academic_year)>=2027)
      && /^(alam (dan )?manusia|adm)( tahun 1)?$/.test(norm(subject));
  }
  function match(map){
    const w=Number(map.week_no), s=Number(map.session_no);
    if(!Number.isInteger(w)||w<1||w>36||![1,2].includes(s))return null;
    const row=sessions[2*(w-1)+s-1];
    const sp=map.source_evidence?.meta?.main_sp||map.sp;
    const codes=v=>String(v).match(/\b\d+\.\d+\.\d+\b/g)||[];
    const actual=codes(sp), expected=codes(row[1]);
    return norm(row[0])===norm(map.title)&&actual.length&&actual.every(c=>expected.includes(c))?row:null;
  }
  function instruction(map){
    const ref=match(map);
    return [
      'Pengajaran bersama Tahun 1. Ikut masa jadual (rujukan 60 minit), objektif dan standard sumber. Bahagian 4–6 ialah tindakan murid. Bahagian 5 mesti melibatkan kerjasama PAK21. Bahagian 7–9 nyatakan bantuan, tugasan teras dan pengayaan yang boleh dijalankan serentak. Bahagian 10–11 beri kaedah dan bukti PBD yang boleh diperhatikan tanpa menetapkan TP murid.',
      'Untuk badan dan sentuhan guna ilustrasi atau situasi rekaan sahaja. Tiada sentuhan antara individu, lakonan ancaman atau pendedahan peribadi. Benarkan murid tidak menyertai aktiviti.',
      ref?'Cadangan jika selaras dengan sumber sahaja. '+ref[2]+' '+ref[3]:''
    ].join(' ');
  }
  function adapt(p,map){
    if(!p?.sourceSteps?.length)return p;
    const ref=match(map);
    const sensitive=/badan|sentuh|rahsia|peribadi|selamat|bahaya|tidak/i.test(map.title)||[1,15,16].includes(Number(map.week_no));
    const pak=ref?.[2]||(sensitive?'Murid boleh memilih jawapan bagi watak rekaan secara senyap.':'Pasangan bergilir menunjukkan hasil tugasan dan memberi satu cadangan.');
    const diff=ref?.[3]||'Tunjukkan satu contoh jika perlu. Minta murid yang bersedia menjelaskan pilihan mereka.';
    const main=p.sourceSteps.length>1?1:0;
    const sourceSteps=p.sourceSteps.map((step,i)=>{
      const role=i===main?'Selaras aktiviti kumpulan.':i===0?'Tunjukkan contoh.':'Semak hasil bersama murid.';
      const observe=i===0?'Kenal pasti murid yang memerlukan bimbingan.':'Catat bukti PBD berdasarkan kriteria kejayaan.';
      const safety=sensitive&&i===0?' Gunakan situasi rekaan. Tiada sentuhan antara individu atau perkongsian peribadi. Penyertaan sukarela.':'';
      const text=[
        typeof step==="string"?step:step.text,
        'Guru 1 • '+role+(i===main?' PAK21 • '+pak:''),
        'Guru 2 • '+(i===main?'PdP Terbeza • '+diff:observe)+safety
      ].join('\n');
      return typeof step==="string"?{text}:{...step,text};
    });
    return {...p,sourceSteps};
  }
  root.rphAlamT1={applies,instruction,adapt};
  const build=root.buildSourceAwarePedagogy;
  if(typeof build==='function'){
    root.buildSourceAwarePedagogy=function(map,...args){
      const p=build.call(this,map,...args);
      return Number(map?.year)===1&&applies(root.getSubject?.(map.subject_id)?.name,map)?adapt(p,map):p;
    };
  }
})(window);
