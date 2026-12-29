import json,os,urllib.parse,subprocess
want=["Brass/F Horn/sus","Brass/Tenor Trombone/sus","Brass/Trumpet/susvib","Brass/Tuba/sus","Strings/Cello Section/susvib","Strings/Cello Section/spic","Strings/Violin Section/susVib","Strings/Violin Section/Spic","Strings/Violin Section/Trem","Strings/Viola Section/susvib","Strings/Viola Section/spic","Strings/Solo Contrabass/SusVib","Strings/Harp","Percussion/Timpani","Percussion/Timpani/Rolls","Percussion/Glock","VSCO 1 Percussion/varMetal/Cymbals/clash","VSCO 1 Percussion/varMetal/Cymbals/susp","VSCO 1 Percussion/drums/bass","Woodwinds/Flute/susvib"]
n=0
with open("urls.txt","w") as f:
  for x in json.load(open("tree.json"))["tree"]:
    d,_,b=x["path"].rpartition("/")
    if x["type"]=="blob" and d in want and b.lower().endswith(".wav"):
      o="samples/"+x["path"]
      if os.path.exists(o) and os.path.getsize(o)==x["size"]: continue
      f.write(f'url="https://raw.githubusercontent.com/sgossner/VSCO-2-CE/master/{urllib.parse.quote(x["path"])}"\noutput="{o}"\n');n+=1
print(n)
