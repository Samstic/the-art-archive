# The Art Archive

<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Museum Catalog Portfolio</title>

<style>
@import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;600&family=Inter:wght@300;400;500&family=Oswald:wght@300;500&display=swap');

/* =====================
   COLOR SYSTEM
===================== */
:root{
    --bg:#0b0b0b;
    --panel:#121212;
    --soft:#1a1a1a;

    --text:#f5f5f5;
    --dim:#9a9a9a;

    --accent:#c6a96b;
}

/* =====================
   RESET
===================== */
*{
    margin:0;
    padding:0;
    box-sizing:border-box;
}

body{
    background:linear-gradient(to bottom, #0b0b0b, #101010);
    color:var(--text);
    font-family:'Inter',sans-serif;
}

/* =====================
   TOP BAR (MUSEUM HEADER)
===================== */
.topbar{
    position:fixed;
    top:0;
    width:100%;
    display:flex;
    justify-content:space-between;
    padding:14px 60px;
    font-size:11px;
    letter-spacing:3px;
    background:rgba(10,10,10,0.7);
    backdrop-filter:blur(12px);
    border-bottom:1px solid rgba(198,169,107,0.2);
    z-index:1000;
}

.topbar div:first-child{
    color:var(--accent);
}

/* push content below bar */
body{
    padding-top:60px;
}

/* =====================
   PAGE SYSTEM (PRINT STYLE)
===================== */
.page{
    min-height:100vh;
    padding:100px 120px;
    page-break-after:always;
    background:var(--panel);
    border:1px solid rgba(255,255,255,0.05);
}

/* =====================
   COVER
===================== */
.cover{
    display:flex;
    flex-direction:column;
    justify-content:center;
}

.cover h1{
    font-family:'Playfair Display',serif;
    font-size:72px;
    margin-bottom:20px;
}

.cover p{
    color:var(--dim);
    letter-spacing:4px;
}

/* =====================
   ABOUT ARTIST
===================== */
.about{
    display:grid;
    grid-template-columns:1fr 1fr;
    gap:80px;
    align-items:center;
}

.artist-img{
    background:var(--soft);
    border:1px solid rgba(198,169,107,0.2);
    padding:40px;
    display:flex;
    justify-content:center;
    align-items:center;
    position:relative;
    cursor:pointer;
}

.artist-img img{
    width:100%;
    height:100%;
    object-fit:contain;
}

.artist-img span{
    position:absolute;
    font-size:10px;
    color:var(--dim);
}

.artist-img input{display:none;}

.artist-info h2{
    font-family:'Playfair Display';
    font-size:48px;
    margin-bottom:20px;
}

.artist-info p{
    color:var(--dim);
    line-height:1.8;
}

/* =====================
   ARTWORK LAYOUT
===================== */
.artwork{
    display:grid;
    grid-template-columns:1fr 1fr;
    gap:90px;
    align-items:center;
}

.artwork:nth-child(even) .image{
    order:2;
}

/* =====================
   IMAGE FRAME (NO CROPPING)
===================== */
.image{
    background:var(--soft);
    border:1px solid rgba(198,169,107,0.15);
    box-shadow:0 10px 40px rgba(0,0,0,0.5);
    padding:40px;
    display:flex;
    justify-content:center;
    align-items:center;
    position:relative;
    cursor:pointer;
}

.image img{
    width:100%;
    height:100%;
    object-fit:contain;
}

.image span{
    position:absolute;
    font-size:10px;
    color:var(--dim);
}

.image input{display:none;}

/* =====================
   INFO PANEL
===================== */
.info{
    display:flex;
    flex-direction:column;
    gap:18px;
}

.info::before{
    content:"";
    width:50px;
    height:1px;
    background:var(--accent);
    display:block;
    margin-bottom:10px;
}

/* Artwork name */
.art-title{
    font-family:'Playfair Display';
    font-size:52px;
    color:var(--text);
}

/* Medium / metadata */
.meta{
    font-family:'Oswald';
    font-size:12px;
    letter-spacing:2px;
    color:var(--accent);
    text-transform:uppercase;
}

/* Description */
.desc{
    color:var(--dim);
    line-height:1.8;
}

/* Price */
.price{
    color:var(--accent);
    font-size:18px;
    font-weight:500;
}

/* =====================
   PRINT MODE (PDF SAFE)
===================== */
@media print{
    body{
        background:white;
        color:black;
        padding-top:0;
    }

    .page{
        background:white;
        border:none;
    }

    .topbar{
        display:none;
    }
}








    

PRIVATE COLLECTION


    

MUSEUM CATALOG • 2026






    

THE ART ARCHIVE


    

A CURATED MUSEUM PORTFOLIO






    


        UPLOAD ARTIST IMAGE
        
        
    



    


        

Artist Name


        


            Write the artist biography, , inspiration, and conceptual direction of the collection.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/38cac812-f6c2-416d-ba71-d9bd177e7bce).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
